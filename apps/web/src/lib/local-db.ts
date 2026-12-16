import type { AttachmentMeta, TaskListQuery, TaskListResponse, TaskProjection } from "@tusk2/shared";
import { get, set } from "idb-keyval";

/**
 * Local projection store (IndexedDB).
 * Kept SQL-shaped in API/contract; browser uses IDB to avoid sql.js ESM/WASM
 * default-export breakage under Vite in Docker/dev.
 */

const TASKS_KEY = "tusk2.local.tasks";
const TAGS_KEY = "tusk2.local.tags";
const CATEGORIES_KEY = "tusk2.local.categories";

type TagRow = { id: string; name: string; color?: string };
type CategoryRow = { id: string; name: string };

async function readTasks(): Promise<Record<string, TaskProjection>> {
  return ((await get<Record<string, TaskProjection>>(TASKS_KEY)) ?? {}) as Record<
    string,
    TaskProjection
  >;
}

async function writeTasks(tasks: Record<string, TaskProjection>) {
  await set(TASKS_KEY, tasks);
}

export async function replaceLocalTasks(tasks: Record<string, TaskProjection>) {
  await writeTasks(tasks);
}

export async function upsertLocalTask(task: TaskProjection) {
  const tasks = await readTasks();
  tasks[task.id] = task;
  await writeTasks(tasks);
}

export async function deleteLocalTask(id: string) {
  const tasks = await readTasks();
  delete tasks[id];
  await writeTasks(tasks);
}

export async function upsertLocalTag(id: string, name: string, color?: string) {
  const tags = ((await get<Record<string, TagRow>>(TAGS_KEY)) ?? {}) as Record<string, TagRow>;
  tags[id] = { id, name, color };
  await set(TAGS_KEY, tags);
}

export async function deleteLocalTag(id: string) {
  const tags = ((await get<Record<string, TagRow>>(TAGS_KEY)) ?? {}) as Record<string, TagRow>;
  delete tags[id];
  await set(TAGS_KEY, tags);
}

export async function upsertLocalCategory(id: string, name: string) {
  const cats = ((await get<Record<string, CategoryRow>>(CATEGORIES_KEY)) ?? {}) as Record<
    string,
    CategoryRow
  >;
  cats[id] = { id, name };
  await set(CATEGORIES_KEY, cats);
}

export async function deleteLocalCategory(id: string) {
  const cats = ((await get<Record<string, CategoryRow>>(CATEGORIES_KEY)) ?? {}) as Record<
    string,
    CategoryRow
  >;
  delete cats[id];
  await set(CATEGORIES_KEY, cats);
}

export async function listLocalTasks(query: TaskListQuery): Promise<TaskListResponse> {
  const tasks = Object.values(await readTasks());
  const status = query.status ?? query.filters?.status;
  const categoryId = query.categoryId ?? query.filters?.categoryId;
  const q = query.q ?? query.filters?.q;
  const tagId = query.tagId ?? query.filters?.tagId;

  let filtered = tasks;
  if (status) filtered = filtered.filter((t) => t.status === status);
  if (categoryId) filtered = filtered.filter((t) => t.categoryId === categoryId);
  if (q) {
    const needle = q.toLowerCase();
    filtered = filtered.filter((t) => t.title.toLowerCase().includes(needle));
  }
  if (tagId) filtered = filtered.filter((t) => t.tagIds.includes(tagId));

  const dir = query.sortDir === "asc" ? 1 : -1;
  filtered.sort((a, b) => {
    const av = a[query.sortBy === "updatedAt" ? "updatedAt" : query.sortBy] ?? "";
    const bv = b[query.sortBy === "updatedAt" ? "updatedAt" : query.sortBy] ?? "";
    if (av === bv) return 0;
    return av > bv ? dir : -dir;
  });

  const total = filtered.length;
  const start = (query.page - 1) * query.pageSize;
  const items = filtered.slice(start, start + query.pageSize);
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function listLocalTags() {
  const tags = ((await get<Record<string, TagRow>>(TAGS_KEY)) ?? {}) as Record<string, TagRow>;
  return Object.values(tags).sort((a, b) => a.name.localeCompare(b.name));
}

export async function listLocalCategories() {
  const cats = ((await get<Record<string, CategoryRow>>(CATEGORIES_KEY)) ?? {}) as Record<
    string,
    CategoryRow
  >;
  return Object.values(cats).sort((a, b) => a.name.localeCompare(b.name));
}

// silence unused type import if tree-shaken differently
export type { AttachmentMeta };
