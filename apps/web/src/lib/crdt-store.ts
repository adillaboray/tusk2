import * as Automerge from "@automerge/automerge";
import type { AttachmentMeta, TaskProjection, TaskStatus, TaskUpsert } from "@tusk2/shared";
import { get, set } from "idb-keyval";
import { toast } from "@tusk2/ui";
import { ensureAccessToken, trpc } from "./api";
import { flushPendingBlobUploads } from "./blobs";
import {
  deleteLocalTask,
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

function emit() {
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

function setSyncStatus(next: SyncStatus) {
  syncStatus = next;
  emit();
}

async function persistDoc() {
  await set(DOC_KEY, Automerge.save(doc));
}

async function projectAll() {
  for (const [id, tag] of Object.entries(doc.tags)) {
    if (!tag.deleted) await upsertLocalTag(id, tag.name, tag.color ?? undefined);
  }
  for (const [id, cat] of Object.entries(doc.categories)) {
    if (!cat.deleted) await upsertLocalCategory(id, cat.name);
  }
  for (const [id, task] of Object.entries(doc.tasks)) {
    if (task.deleted) {
      await deleteLocalTask(id);
      continue;
    }
    await upsertLocalTask({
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
}

export async function initCrdtStore() {
  const saved = await get<Uint8Array>(DOC_KEY);
  if (saved) {
    doc = Automerge.load<DocShape>(saved);
  }
  await projectAll();
  emit();
}

export async function upsertTask(input: TaskUpsert): Promise<TaskProjection> {
  const now = new Date().toISOString();
  const id = input.id ?? crypto.randomUUID();
  const existing = doc.tasks[id];
  const title = String(input.title ?? "").trim();
  if (!title) throw new Error("Title is required");

  const description = String(input.description ?? "");
  const status = (input.status ?? "todo") as TaskStatus;
  const progress = input.progress == null ? null : Number(input.progress);
  const categoryId = input.categoryId ?? null;
  const tagIds = [...(input.tagIds ?? [])].filter(Boolean);
  const attachments = [...(input.attachments ?? [])].map((a) => ({
    hash: a.hash,
    name: a.name,
    mime: a.mime,
    size: a.size,
  }));
  const createdAt = existing?.createdAt ?? now;

  // Mutate field-by-field inside the change callback (Automerge-safe; no `undefined`).
  doc = Automerge.change(doc, (d) => {
    if (!d.tasks) d.tasks = {};
    d.tasks[id] = {
      title,
      description,
      status,
      progress: Number.isFinite(progress as number) ? (progress as number) : null,
      categoryId,
      tagIds,
      attachments,
      createdAt,
      updatedAt: now,
      deleted: false,
    };
  });

  await persistDoc();

  const projection: TaskProjection = {
    id,
    title,
    description,
    status,
    progress: Number.isFinite(progress as number) ? (progress as number) : null,
    categoryId,
    tagIds,
    attachments,
    createdAt,
    updatedAt: now,
  };
  await upsertLocalTask(projection);
  setSyncStatus("pending");
  emit();
  // Defer sync so UI can close immediately; sync must not block create.
  queueMicrotask(() => {
    void syncNow();
  });
  return projection;
}

export async function removeTask(id: string) {
  doc = Automerge.change(doc, (d) => {
    if (!d.tasks[id]) return;
    d.tasks[id]!.deleted = true;
    d.tasks[id]!.updatedAt = new Date().toISOString();
  });
  await persistDoc();
  await deleteLocalTask(id);
  setSyncStatus("pending");
  emit();
  void syncNow();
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
  setSyncStatus("pending");
  emit();
  void syncNow();
  return id;
}

export async function upsertCategory(name: string) {
  const id = crypto.randomUUID();
  doc = Automerge.change(doc, (d) => {
    d.categories[id] = { name, deleted: false };
  });
  await persistDoc();
  await upsertLocalCategory(id, name);
  setSyncStatus("pending");
  emit();
  void syncNow();
  return id;
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function syncNow() {
  if (!navigator.onLine) {
    setSyncStatus("offline");
    return;
  }
  const token = await ensureAccessToken();
  if (!token) {
    // Local edits still work; sync requires sign-in.
    setSyncStatus("offline");
    return;
  }
  setSyncStatus("pending");
  try {
    await flushPendingBlobUploads();
    const messageBase64 = bytesToBase64(Automerge.save(doc));
    const res = await trpc.sync.pushPull.mutate({ messageBase64 });
    if (res.messageBase64) {
      const remote = Automerge.load<DocShape>(base64ToBytes(res.messageBase64));
      doc = Automerge.merge(doc, remote);
      await persistDoc();
      await projectAll();
    }
    setSyncStatus("synced");
    emit();
  } catch (err) {
    console.warn("sync failed", err);
    setSyncStatus("error");
    emit();
    const message = err instanceof Error ? err.message : "Sync failed";
    toast.error(message.includes("Unauthorized") || message.includes("401")
      ? "Session expired — sign in again to sync"
      : `Sync failed: ${message}`);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    void syncNow();
  });
  window.addEventListener("offline", () => setSyncStatus("offline"));
}
