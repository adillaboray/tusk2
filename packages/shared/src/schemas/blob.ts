import { z } from "zod";
import { ALLOWED_IMAGE_MIMES, MAX_ATTACHMENT_BYTES } from "../constants";

export const blobCreateInputSchema = z.object({
  hash: z.string().min(16),
  mime: z.enum(ALLOWED_IMAGE_MIMES),
  size: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
  name: z.string().min(1).max(255),
});

export const blobCreateOutputSchema = z.object({
  hash: z.string(),
  exists: z.boolean(),
  uploadRequired: z.boolean(),
});

export type BlobCreateInput = z.infer<typeof blobCreateInputSchema>;
