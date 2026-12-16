import * as Automerge from "@automerge/automerge";
import type { TaskProjection } from "@tusk2/shared";
import { db } from "./db";
import {
  deleteTaskProjection,
  upsertCategoryProjection,
  upsertTagProjection,
  upsertTaskProjection,
} from "./projections";

type DocShape = {
  tasks: Record<
    string,
    {
      title: string;
      description: string;
      status: "todo" | "doing" | "done";
      progress: number | null;
      categoryId: string | null;
      tagIds: string[];
      attachments: TaskProjection["attachments"];
      createdAt: string;
      updatedAt: string;
      deleted?: boolean;
    }
  >;
  tags: Record<string, { name: string; color?: string; deleted?: boolean }>;
  categories: Record<string, { name: string; deleted?: boolean }>;
};

function emptyDoc(): Automerge.Doc<DocShape> {
  return Automerge.from<DocShape>({ tasks: {}, tags: {}, categories: {} });
}

/** `Automerge.from()` with no user edits — one initial change. */
function isVirginDoc(doc: Automerge.Doc<DocShape>): boolean {
  return Automerge.getAllChanges(doc).length <= 1;
}

function liveTaskCount(doc: Automerge.Doc<DocShape>): number {
  return Object.values(doc.tasks ?? {}).filter((t) => t && !t.deleted).length;
}

export function loadUserDoc(userId: string): Automerge.Doc<DocShape> {
  const row = db.prepare("SELECT doc_bytes FROM sync_docs WHERE user_id = ?").get(userId) as
    | { doc_bytes: Uint8Array | Buffer }
    | null;
  if (!row) return emptyDoc();
  const bytes = row.doc_bytes instanceof Uint8Array ? row.doc_bytes : new Uint8Array(row.doc_bytes);
  return Automerge.load<DocShape>(bytes);
}

export function saveUserDoc(userId: string, doc: Automerge.Doc<DocShape>) {
  const bytes = Automerge.save(doc);
  db.prepare(
    `INSERT INTO sync_docs (user_id, doc_bytes, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET doc_bytes = excluded.doc_bytes, updated_at = excluded.updated_at`,
  ).run(userId, bytes, new Date().toISOString());
  projectDoc(userId, doc);
}

export function projectDoc(userId: string, doc: Automerge.Doc<DocShape>) {
  for (const [id, tag] of Object.entries(doc.tags ?? {})) {
    if (tag.deleted) continue;
    upsertTagProjection(userId, id, tag.name, tag.color);
  }
  for (const [id, cat] of Object.entries(doc.categories ?? {})) {
    if (cat.deleted) continue;
    upsertCategoryProjection(userId, id, cat.name);
  }
  for (const [id, task] of Object.entries(doc.tasks ?? {})) {
    if (task.deleted) {
      deleteTaskProjection(userId, id);
      continue;
    }
    upsertTaskProjection(userId, {
      id,
      title: task.title,
      description: task.description ?? "",
      status: task.status,
      progress: task.progress ?? null,
      categoryId: task.categoryId ?? null,
      tagIds: [...(task.tagIds ?? [])],
      // Plain objects — Automerge proxies can break JSON/output validation.
      attachments: [...(task.attachments ?? [])].map((a) => ({
        hash: a.hash,
        name: a.name,
        mime: a.mime,
        size: a.size,
      })),
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    });
  }
}

/** Apply a full Automerge document binary from the client (MVP merge). */
export function mergeClientDoc(userId: string, clientBytes: Uint8Array): Uint8Array {
  const clientDoc = Automerge.load<DocShape>(clientBytes);
  const row = db.prepare("SELECT doc_bytes FROM sync_docs WHERE user_id = ?").get(userId) as
    | { doc_bytes: Uint8Array | Buffer }
    | null;

  // First sync: adopt the client doc. Merging with a fresh Automerge.from() empty
  // doc is unreliable (~50% drops all client tasks — independent histories).
  if (!row) {
    saveUserDoc(userId, clientDoc);
    return Automerge.save(clientDoc);
  }

  const bytes = row.doc_bytes instanceof Uint8Array ? row.doc_bytes : new Uint8Array(row.doc_bytes);
  const serverDoc = Automerge.load<DocShape>(bytes);

  // Another device with no local edits, or an empty doc from a bad earlier merge,
  // must receive the server doc — not merge a separate Automerge root.
  if (isVirginDoc(clientDoc) || (liveTaskCount(clientDoc) === 0 && liveTaskCount(serverDoc) > 0)) {
    return bytes;
  }

  const merged = Automerge.merge(serverDoc, clientDoc);
  const mergedLive = liveTaskCount(merged);
  const bestLive = Math.max(liveTaskCount(serverDoc), liveTaskCount(clientDoc));
  // Independent histories can drop every task. Keep the richer doc instead of a lossy merge.
  if (mergedLive < bestLive) {
    const winner = liveTaskCount(clientDoc) >= liveTaskCount(serverDoc) ? clientDoc : serverDoc;
    saveUserDoc(userId, winner);
    return Automerge.save(winner);
  }

  saveUserDoc(userId, merged);
  return Automerge.save(merged);
}
