import { z } from "zod";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, TASK_STATUSES } from "../constants";
import { taskProjectionSchema } from "./task";

/** Flat query shape so OpenAPI GET params stay scalar-compatible. */
export const taskListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  sortBy: z.enum(["updatedAt", "title", "status", "progress"]).default("updatedAt"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
  status: z.enum(TASK_STATUSES).optional(),
  tagId: z.string().optional(),
  categoryId: z.string().optional(),
  q: z.string().max(200).optional(),
});

export const taskListResponseSchema = z.object({
  items: z.array(taskProjectionSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
});

export type TaskListQuery = z.infer<typeof taskListQuerySchema> & {
  /** Convenience alias used by local UI code */
  filters?: {
    status?: (typeof TASK_STATUSES)[number];
    tagId?: string;
    categoryId?: string;
    q?: string;
  };
};

export type TaskListResponse = z.infer<typeof taskListResponseSchema>;

export function normalizeTaskListQuery(input: z.infer<typeof taskListQuerySchema>) {
  return {
    page: input.page,
    pageSize: input.pageSize,
    sortBy: input.sortBy,
    sortDir: input.sortDir,
    filters: {
      status: input.status,
      tagId: input.tagId,
      categoryId: input.categoryId,
      q: input.q,
    },
  };
}
