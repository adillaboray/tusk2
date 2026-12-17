import * as Automerge from "@automerge/automerge";
import type { AttachmentMeta, TaskStatus } from "@tusk2/shared";

export type TaskRecord = {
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
};

type TaskDoc = { tasks: Record<string, TaskRecord> };

export type TaskWrite = {
  title: string;
  description?: string;
  status?: TaskStatus;
  progress?: number | null;
  categoryId?: string | null;
  tagIds?: string[];
  attachments?: AttachmentMeta[];
};

function plainAttachments(attachments: readonly AttachmentMeta[] | undefined): AttachmentMeta[] {
  return [...(attachments ?? [])].map((item) => ({
    hash: item.hash,
    name: item.name,
    mime: item.mime,
    size: item.size,
  }));
}

/**
 * Update scalar fields on the existing task object.
 * Replacing the whole object makes concurrent edits last-writer-wins.
 */
export function applyTaskUpsert<T extends TaskDoc>(
  doc: Automerge.Doc<T>,
  input: TaskWrite,
  now: string,
  id: string,
): Automerge.Doc<T> {
  const title = String(input.title ?? "").trim();
  if (!title) throw new Error("Title is required");
  const description = String(input.description ?? "");
  const status = (input.status ?? "todo") as TaskStatus;
  const progressValue = input.progress == null ? null : Number(input.progress);
  const progress = Number.isFinite(progressValue as number) ? (progressValue as number) : null;
  const categoryId = input.categoryId ?? null;
  const tagIds = [...(input.tagIds ?? [])].filter(Boolean);
  const attachments = plainAttachments(input.attachments);

  return Automerge.change(doc, (draft) => {
    if (!draft.tasks) draft.tasks = {} as T["tasks"];
    const current = draft.tasks[id];
    if (!current) {
      draft.tasks[id] = {
        title,
        description,
        status,
        progress,
        categoryId,
        tagIds,
        attachments,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };
      return;
    }
    // Skip unchanged scalars so a peer editing another field is not overwritten.
    if (current.title !== title) current.title = title;
    if (current.description !== description) current.description = description;
    if (current.status !== status) current.status = status;
    if (current.progress !== progress) current.progress = progress;
    if (current.categoryId !== categoryId) current.categoryId = categoryId;
    current.updatedAt = now;
    if (current.deleted) current.deleted = false;
    if (!sameStrings(current.tagIds, tagIds)) current.tagIds = tagIds;
    if (!sameAttachments(current.attachments, attachments)) current.attachments = attachments;
  });
}

function sameStrings(left: readonly string[] | undefined, right: readonly string[]) {
  if (!left || left.length !== right.length) return false;
  return left.every((value, index) => value === right[index]);
}

function sameAttachments(
  left: readonly AttachmentMeta[] | undefined,
  right: readonly AttachmentMeta[],
) {
  if (!left || left.length !== right.length) return false;
  return left.every(
    (item, index) =>
      item.hash === right[index]?.hash &&
      item.name === right[index]?.name &&
      item.mime === right[index]?.mime &&
      item.size === right[index]?.size,
  );
}

/**
 * Copy projection rows into the CRDT only when the id is absent.
 * A `deleted` tombstone must stay deleted.
 */
export function rehydrateMissingTasks<T extends TaskDoc>(
  doc: Automerge.Doc<T>,
  tasks: readonly (TaskRecord & { id: string })[],
): Automerge.Doc<T> {
  const missing = tasks.filter((task) => !doc.tasks?.[task.id]);
  if (missing.length === 0) return doc;
  return Automerge.change(doc, (draft) => {
    if (!draft.tasks) draft.tasks = {} as T["tasks"];
    for (const task of missing) {
      draft.tasks[task.id] = {
        title: task.title,
        description: task.description ?? "",
        status: task.status,
        progress: task.progress ?? null,
        categoryId: task.categoryId ?? null,
        tagIds: [...(task.tagIds ?? [])],
        attachments: plainAttachments(task.attachments),
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        deleted: false,
      };
    }
  });
}
