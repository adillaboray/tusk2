import { z } from "zod";

/** Automerge sync message as base64 (HTTP fallback). */
export const syncPushPullInputSchema = z.object({
  messageBase64: z.string().min(1),
});

export const syncPushPullOutputSchema = z.object({
  messageBase64: z.string().nullable(),
});

export type SyncPushPullInput = z.infer<typeof syncPushPullInputSchema>;
