import * as Automerge from "@automerge/automerge";
import type { AttachmentMeta, TaskProjection, TaskStatus, TaskUpsert } from "@tusk2/shared";
import { isVirginDoc, liveTaskCount, resolveDoc } from "@tusk2/shared/doc-merge";
import { get, set } from "idb-keyval";
import { removePendingBlob } from "./blobs";
import { publishStoreChanged } from "./store-broadcast";
import { applyTaskUpsert, rehydrateMissingTasks } from "./task-doc";
import {
  deleteLocalCategory,
  deleteLocalTag,
  deleteLocalTask,
  listLocalTasks,
  replaceLocalTasks,
  upsertLocalCategory,
  upsertLocalTag,
  upsertLocalTask,
} from "./local-db";

const DOC_KEY = "tusk2.automerge.doc";

type DocShape = {
  tasks: Record<
    string,
    {
      title: string;
      description: string;
      status: TaskStatus;
      progress: number | null;
      categoryId: string | null;
      tagIds: string[];
      attachments: AttachmentMeta[];
      createdAt: string;
      updatedAt: string;
      deleted?: boolean;
    }
  >;
  tags: Record<string, { name: string; color?: string | null; deleted?: boolean }>;
  categories: Record<string, { name: string; deleted?: boolean }>;
};

let doc: Automerge.Doc<DocShape> = Automerge.from<DocShape>({
  tasks: {},
  tags: {},
  categories: {},
});

export type SyncStatus = "synced" | "pending" | "error" | "offline";
let syncStatus: SyncStatus = "offline";
const listeners = new Set<() => void>();

/** Injected by SyncEngine — DocStore never talks to the hub itself. */
let syncRequestHandler: (() => void) | null = null;

export function setSyncRequestHandler(handler: (() => void) | null) {
  syncRequestHandler = handler;
}

function requestSync() {
  syncRequestHandler?.();
}

export function emit() {
  for (const l of listeners) l();
}

export function subscribeStore(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSyncStatus() {
  return syncStatus;
}

/** Status bus lives here; SyncEngine calls this (grill B2). */
export function setSyncStatus(next: SyncStatus) {
  syncStatus = next;
  emit();
}

async function persistDoc() {
  await set(DOC_KEY, Automerge.save(doc));
  publishStoreChanged();
}

/** True when this browser has never persisted an Automerge doc. */
export async function hasPersistedDoc() {
  return (await get<Uint8Array>(DOC_KEY)) != null;
}

/** True when this browser has no Automerge history and no live tasks to adopt-client. */
export function isLocalStoreVirgin() {
  return isVirginDoc(doc) && liveTaskCount(doc) === 0;
}

/**
 * Reload Automerge from IndexedDB after another tab wrote.
 * Does not persist or broadcast — the peer already saved the bytes.
 */
export async function rehydrateFromPeer() {
  const saved = await get<Uint8Array>(DOC_KEY);
  if (saved) {
    doc = Automerge.load<DocShape>(saved);
  }
  await projectAll();
  emit();
}

/** Copy projection-only tasks back into Automerge before push.
 * A bad merge can empty the CRDT while IndexedDB still shows the list. */
export async function ensureDocIncludesLocalTasks() {
  const { items } = await listLocalTasks({
    page: 1,
    pageSize: 500,
    sortBy: "updatedAt",
    sortDir: "desc",
  });
  const next = rehydrateMissingTasks(doc, items);
  if (next === doc) return;
  doc = next;
  await persistDoc();
}

/** Live tasks from this tab's in-memory Automerge doc (not shared IndexedDB). */
export function listDocTasks(): TaskProjection[] {
  const items: TaskProjection[] = [];
  for (const [id, task] of Object.entries(doc.tasks)) {
    if (task.deleted) continue;
    items.push({
      id,
      title: task.title,
      description: task.description,
      status: task.status,
      progress: task.progress,
      categoryId: task.categoryId,
      tagIds: [...task.tagIds],
      attachments: [...task.attachments],
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    });
  }
  return items;
}

async function projectAll() {
  for (const [id, tag] of Object.entries(doc.tags)) {
    if (tag.deleted) {
      await deleteLocalTag(id);
      continue;
    }
    await upsertLocalTag(id, tag.name, tag.color ?? undefined);
  }
  for (const [id, cat] of Object.entries(doc.categories)) {
    if (cat.deleted) {
      await deleteLocalCategory(id);
      continue;
    }
    await upsertLocalCategory(id, cat.name);
  }
  const nextTasks: Record<string, TaskProjection> = {};
  for (const [id, task] of Object.entries(doc.tasks)) {
    if (task.deleted) continue;
    nextTasks[id] = {
      id,
      title: task.title,
      description: task.description,
      status: task.status,
      progress: task.progress,
      categoryId: task.categoryId,
      tagIds: [...task.tagIds],
      attachments: [...task.attachments],
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };
  }
  await replaceLocalTasks(nextTasks);
}

export async function initCrdtStore() {
  const saved = await get<Uint8Array>(DOC_KEY);
  if (saved) {
    doc = Automerge.load<DocShape>(saved);
  }
  await ensureDocIncludesLocalTasks();
  await projectAll();
  emit();
}

/** Bytes for hub pushPull — SyncEngine only. */
export function exportDocBytes(): Uint8Array {
  return Automerge.save(doc);
}

/** Marker kept in the production bundle so a deploy can be verified. */
export const SYNC_WIRE = "tusk2-sync-phase-a-1";

/** Merge remote hub doc, persist, reproject — SyncEngine only. */
export async function importMergedRemote(remoteBytes: Uint8Array) {
  const remote = Automerge.load<DocShape>(remoteBytes);
  // Tie breaks toward the hub so a forked device converges. Shared history merges,
  // so a peer with more tasks does not discard local field edits.
  doc = resolveDoc(doc, remote, "remote").doc;
  (globalThis as { __TUSK2_SYNC__?: string }).__TUSK2_SYNC__ = SYNC_WIRE;
  await persistDoc();
  await projectAll();
  emit();
}

function markLocalPending(opts?: { deferSync?: boolean }) {
  setSyncStatus("pending");
  if (opts?.deferSync) {
    queueMicrotask(() => requestSync());
  } else {
    requestSync();
  }
}

export async function upsertTask(input: TaskUpsert): Promise<TaskProjection> {
  const now = new Date().toISOString();
  const id = input.id ?? crypto.randomUUID();
  doc = applyTaskUpsert(doc, input, now, id);
  await persistDoc();

  const saved = doc.tasks[id];
  if (!saved) throw new Error("Task missing after write");
  const projection: TaskProjection = {
    id,
    title: saved.title,
    description: saved.description,
    status: saved.status,
    progress: saved.progress,
    categoryId: saved.categoryId,
    tagIds: [...saved.tagIds],
    attachments: [...saved.attachments],
    createdAt: saved.createdAt,
    updatedAt: saved.updatedAt,
  };
  await upsertLocalTask(projection);
  // Status/emit now; defer hub schedule so UI can close immediately (C1).
  markLocalPending({ deferSync: true });
  return projection;
}

export async function removeTask(id: string) {
  const pendingHashes = [...(doc.tasks[id]?.attachments ?? [])].map((a) => a.hash);
  doc = Automerge.change(doc, (d) => {
    if (!d.tasks[id]) return;
    d.tasks[id]!.deleted = true;
    d.tasks[id]!.updatedAt = new Date().toISOString();
  });
  await persistDoc();
  await deleteLocalTask(id);
  // Drop offline-queued bytes for this task so sync does not upload orphans.
  await Promise.all(pendingHashes.map((hash) => removePendingBlob(hash)));
  markLocalPending();
}

export async function upsertTag(name: string, color?: string) {
  const id = crypto.randomUUID();
  const colorValue = color ?? null;
  doc = Automerge.change(doc, (d) => {
    // Never write `undefined` into Automerge (throws RangeError).
    if (colorValue === null) {
      d.tags[id] = { name, deleted: false };
    } else {
      d.tags[id] = { name, color: colorValue, deleted: false };
    }
  });
  await persistDoc();
  await upsertLocalTag(id, name, colorValue ?? undefined);
  markLocalPending();
  return id;
}

export async function renameTag(id: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Tag name is required");
  const existing = doc.tags[id];
  if (!existing || existing.deleted) throw new Error("Tag not found");
  const colorValue = existing.color ?? null;
  doc = Automerge.change(doc, (d) => {
    if (colorValue === null) {
      d.tags[id] = { name: trimmed, deleted: false };
    } else {
      d.tags[id] = { name: trimmed, color: colorValue, deleted: false };
    }
  });
  await persistDoc();
  await upsertLocalTag(id, trimmed, colorValue ?? undefined);
  markLocalPending();
}

export async function removeTag(id: string) {
  if (!doc.tags[id] || doc.tags[id]!.deleted) return;
  doc = Automerge.change(doc, (d) => {
    if (!d.tags[id]) return;
    d.tags[id]!.deleted = true;
  });
  await persistDoc();
  await deleteLocalTag(id);
  markLocalPending();
}

export async function upsertCategory(name: string) {
  const id = crypto.randomUUID();
  doc = Automerge.change(doc, (d) => {
    d.categories[id] = { name, deleted: false };
  });
  await persistDoc();
  await upsertLocalCategory(id, name);
  markLocalPending();
  return id;
}

export async function renameCategory(id: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Category name is required");
  const existing = doc.categories[id];
  if (!existing || existing.deleted) throw new Error("Category not found");
  doc = Automerge.change(doc, (d) => {
    d.categories[id] = { name: trimmed, deleted: false };
  });
  await persistDoc();
  await upsertLocalCategory(id, trimmed);
  markLocalPending();
}

export async function removeCategory(id: string) {
  if (!doc.categories[id] || doc.categories[id]!.deleted) return;
  doc = Automerge.change(doc, (d) => {
    if (!d.categories[id]) return;
    d.categories[id]!.deleted = true;
  });
  await persistDoc();
  await deleteLocalCategory(id);
  markLocalPending();
}
