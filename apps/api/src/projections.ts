import type { AttachmentMeta, TaskProjection } from "@tusk2/shared";
import { db } from "./db";

type TaskRow = {
  id: string;
  title: string;
  description: string;
  status: string;
  progress: number | null;
  category_id: string | null;
  tag_ids_json: string;
  attachments_json: string;
  created_at: string;
  updated_at: string;
};

export function rowToTask(row: TaskRow): TaskProjection {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status as TaskProjection["status"],
    progress: row.progress,
    categoryId: row.category_id,
    tagIds: JSON.parse(row.tag_ids_json) as string[],
    attachments: JSON.parse(row.attachments_json) as AttachmentMeta[],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function upsertTaskProjection(userId: string, task: TaskProjection) {
  db.prepare(
    `INSERT INTO task_projections (
      id, user_id, title, description, status, progress, category_id,
      tag_ids_json, attachments_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      status = excluded.status,
      progress = excluded.progress,
      category_id = excluded.category_id,
      tag_ids_json = excluded.tag_ids_json,
      attachments_json = excluded.attachments_json,
      updated_at = excluded.updated_at`,
  ).run(
    task.id,
    userId,
    task.title,
    task.description,
    task.status,
    task.progress,
    task.categoryId,
    JSON.stringify(task.tagIds),
    JSON.stringify(task.attachments),
    task.createdAt,
    task.updatedAt,
  );
}

export function deleteTaskProjection(userId: string, taskId: string) {
  db.prepare("DELETE FROM task_projections WHERE user_id = ? AND id = ?").run(userId, taskId);
}

export function deleteTagProjection(userId: string, id: string) {
  db.prepare("DELETE FROM tag_projections WHERE user_id = ? AND id = ?").run(userId, id);
}

export function deleteCategoryProjection(userId: string, id: string) {
  db.prepare("DELETE FROM category_projections WHERE user_id = ? AND id = ?").run(userId, id);
}

export function upsertTagProjection(userId: string, id: string, name: string, color?: string) {
  db.prepare(
    `INSERT INTO tag_projections (id, user_id, name, color) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, id) DO UPDATE SET name = excluded.name, color = excluded.color`,
  ).run(id, userId, name, color ?? null);
}

export function upsertCategoryProjection(userId: string, id: string, name: string) {
  db.prepare(
    `INSERT INTO category_projections (id, user_id, name) VALUES (?, ?, ?)
     ON CONFLICT(user_id, id) DO UPDATE SET name = excluded.name`,
  ).run(id, userId, name);
}

export function listTasksFromProjections(
  userId: string,
  query: {
    page: number;
    pageSize: number;
    sortBy: "updatedAt" | "title" | "status" | "progress";
    sortDir: "asc" | "desc";
    filters: { status?: string; tagId?: string; categoryId?: string; q?: string };
  },
) {
  const sortMap = {
    updatedAt: "updated_at",
    title: "title",
    status: "status",
    progress: "progress",
  } as const;
  const sortCol = sortMap[query.sortBy];
  const sortDir = query.sortDir === "asc" ? "ASC" : "DESC";

  const where: string[] = ["user_id = ?"];
  const params: Array<string | number> = [userId];

  if (query.filters.status) {
    where.push("status = ?");
    params.push(query.filters.status);
  }
  if (query.filters.categoryId) {
    where.push("category_id = ?");
    params.push(query.filters.categoryId);
  }
  if (query.filters.q) {
    where.push("title LIKE ?");
    params.push(`%${query.filters.q}%`);
  }
  if (query.filters.tagId) {
    where.push("tag_ids_json LIKE ?");
    params.push(`%${query.filters.tagId}%`);
  }

  const whereSql = where.join(" AND ");
  const totalRow = db.prepare(`SELECT COUNT(*) as c FROM task_projections WHERE ${whereSql}`).get(...params) as {
    c: number;
  };
  const offset = (query.page - 1) * query.pageSize;
  const rows = db
    .prepare(
      `SELECT * FROM task_projections WHERE ${whereSql}
       ORDER BY ${sortCol} ${sortDir}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, query.pageSize, offset) as TaskRow[];

  return {
    items: rows.map(rowToTask),
    total: totalRow.c,
    page: query.page,
    pageSize: query.pageSize,
  };
}
