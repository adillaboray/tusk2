import {
  ALLOWED_IMAGE_MIMES,
  blobCreateInputSchema,
  blobCreateOutputSchema,
  MAX_ATTACHMENT_BYTES,
} from "@tusk2/shared";
import { TRPCError } from "@trpc/server";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { db } from "../db";
import { env } from "../env";
import { protectedProcedure, router } from "../trpc";

export const blobsRouter = router({
  create: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/blobs", tags: ["blobs"], protect: true } })
    .input(blobCreateInputSchema)
    .output(blobCreateOutputSchema)
    .mutation(({ ctx, input }) => {
      if (!(ALLOWED_IMAGE_MIMES as readonly string[]).includes(input.mime)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "MIME not allowed" });
      }
      if (input.size > MAX_ATTACHMENT_BYTES) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "File too large" });
      }
      const path = join(env.BLOB_PATH, input.hash);
      const exists = existsSync(path);
      if (!exists) {
        // metadata reserved; binary uploaded via PUT /blobs/:hash
        db.prepare(
          `INSERT OR IGNORE INTO blobs (hash, user_id, mime, size, name, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).run(input.hash, ctx.userId, input.mime, input.size, input.name, new Date().toISOString());
      }
      return { hash: input.hash, exists, uploadRequired: !exists };
    }),
});
