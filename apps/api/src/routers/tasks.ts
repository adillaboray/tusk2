import {
  categorySchema,
  normalizeTaskListQuery,
  tagSchema,
  taskListQuerySchema,
  taskListResponseSchema,
} from "@tusk2/shared";
import { z } from "zod";
import { db } from "../db";
import { listTasksFromProjections } from "../projections";
import { protectedProcedure, router } from "../trpc";

export const tasksRouter = router({
  list: protectedProcedure
    .meta({ openapi: { method: "GET", path: "/tasks", tags: ["tasks"], protect: true } })
    .input(taskListQuerySchema)
    .output(taskListResponseSchema)
    .query(({ ctx, input }) => listTasksFromProjections(ctx.userId, normalizeTaskListQuery(input))),

  listTags: protectedProcedure
    .meta({ openapi: { method: "GET", path: "/tags", tags: ["tasks"], protect: true } })
    .input(z.void())
    .output(z.array(tagSchema))
    .query(({ ctx }) => {
      return db
        .prepare("SELECT id, name, color FROM tag_projections WHERE user_id = ? ORDER BY name")
        .all(ctx.userId) as Array<{ id: string; name: string; color: string | null }>;
    }),

  listCategories: protectedProcedure
    .meta({ openapi: { method: "GET", path: "/categories", tags: ["tasks"], protect: true } })
    .input(z.void())
    .output(z.array(categorySchema))
    .query(({ ctx }) => {
      return db
        .prepare("SELECT id, name FROM category_projections WHERE user_id = ? ORDER BY name")
        .all(ctx.userId) as Array<{ id: string; name: string }>;
    }),
});
