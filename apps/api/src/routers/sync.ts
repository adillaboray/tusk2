import { syncPushPullInputSchema, syncPushPullOutputSchema } from "@tusk2/shared";
import { Buffer } from "node:buffer";
import { mergeClientDoc } from "../sync";
import { protectedProcedure, router } from "../trpc";

export const syncRouter = router({
  pushPull: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/sync", tags: ["sync"], protect: true } })
    .input(syncPushPullInputSchema)
    .output(syncPushPullOutputSchema)
    .mutation(({ ctx, input }) => {
      const clientBytes = new Uint8Array(Buffer.from(input.messageBase64, "base64"));
      if (clientBytes.byteLength > 5_000_000) {
        throw new Error("Sync payload too large");
      }
      const merged = mergeClientDoc(ctx.userId, clientBytes);
      return { messageBase64: Buffer.from(merged).toString("base64") };
    }),
});
