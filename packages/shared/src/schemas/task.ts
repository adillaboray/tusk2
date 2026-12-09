import { z } from "zod";
import { TASK_STATUSES } from "../constants";

export const attachmentMetaSchema = z.object({
  hash: z.string().min(16),
  name: z.string().min(1).max(255),
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  size: z.number().int().positive().max(5 * 1024 * 1024),
});

export const taskStatusSchema = z.enum(TASK_STATUSES);

export const taskProjectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  status: taskStatusSchema,
  progress: z.number().int().min(0).max(100).nullable(),
  categoryId: z.string().nullable(),
  tagIds: z.array(z.string()),
  attachments: z.array(attachmentMetaSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const tagSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(64),
  color: z.string().max(32).optional(),
});

export const categorySchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(64),
});

export const taskUpsertSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(10_000).default(""),
  status: taskStatusSchema.default("todo"),
  progress: z.number().int().min(0).max(100).nullable().optional(),
  categoryId: z.string().nullable().optional(),
  tagIds: z.array(z.string()).default([]),
  attachments: z.array(attachmentMetaSchema).max(10).default([]),
});

export type AttachmentMeta = z.infer<typeof attachmentMetaSchema>;
export type TaskProjection = z.infer<typeof taskProjectionSchema>;
export type Tag = z.infer<typeof tagSchema>;
export type Category = z.infer<typeof categorySchema>;
export type TaskUpsert = z.infer<typeof taskUpsertSchema>;
