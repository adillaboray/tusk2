import * as Automerge from "@automerge/automerge";
import type { TaskProjection } from "@tusk2/shared";
import { db } from "./db";
import { isVirginDoc, resolveDoc } from "@tusk2/shared/doc-merge";
import { hashId, logger } from "./logger";
import {
  deleteCategoryProjection,
  deleteTagProjection,
  deleteTaskProjection,
  upsertCategoryProjection,
  upsertTagProjection,
  upsertTaskProjection,
} from "./projections";

export const MAX_SYNC_BYTES = 5_000_000;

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
    if (tag.deleted) {
      deleteTagProjection(userId, id);
      continue;
    }
    upsertTagProjection(userId, id, tag.name, tag.color);
  }
  for (const [id, cat] of Object.entries(doc.categories ?? {})) {
    if (cat.deleted) {
      deleteCategoryProjection(userId, id);
      continue;
    }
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
  if (clientBytes.byteLength > MAX_SYNC_BYTES) {
    throw new Error("Sync payload too large");
  }
  // Hold the write lock across read-merge-save so two devices cannot each
  // merge against the same snapshot and have the later write drop the earlier one.
  db.exec("BEGIN IMMEDIATE");
  try {
    const saved = mergeClientDocLocked(userId, clientBytes);
    db.exec("COMMIT");
    return saved;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // The transaction was already closed.
    }
    throw err;
  }
}

function mergeClientDocLocked(userId: string, clientBytes: Uint8Array): Uint8Array {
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
  const resolved = resolveDoc(serverDoc, clientDoc, "local");
  if (!resolved.sharedHistory && !isVirginDoc(clientDoc)) {
    logger.warn({
      msg: "sync_independent_history",
      userId: hashId(userId),
      choice: resolved.choice,
    });
  }
  if (resolved.doc === serverDoc) return bytes;

  saveUserDoc(userId, resolved.doc);
  return Automerge.save(resolved.doc);
}
