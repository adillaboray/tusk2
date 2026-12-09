import { initTRPC, TRPCError } from "@trpc/server";
import type { OpenApiMeta } from "trpc-to-openapi";
import { isDeviceActive, touchDevice, verifyAccessToken } from "./auth";
import { hashId, logger } from "./logger";

export type Context = {
  userId: string | null;
  deviceId: string | null;
  requestId: string;
};

export async function createContextFromRequest(req: Request): Promise<Context> {
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const auth = req.headers.get("authorization");
  let userId: string | null = null;
  let deviceId: string | null = null;

  if (auth?.startsWith("Bearer ")) {
    try {
      const claims = await verifyAccessToken(auth.slice(7));
      if (isDeviceActive(claims.did, claims.sub)) {
        userId = claims.sub;
        deviceId = claims.did;
        touchDevice(claims.did);
      }
    } catch {
      // leave unauthenticated
    }
  }

  return { userId, deviceId, requestId };
}

const t = initTRPC.context<Context>().meta<OpenApiMeta>().create();

export const router = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.userId || !ctx.deviceId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  logger.debug({
    requestId: ctx.requestId,
    userIdHash: hashId(ctx.userId),
    deviceIdHash: hashId(ctx.deviceId),
    msg: "authed",
  });
  return next({
    ctx: {
      userId: ctx.userId,
      deviceId: ctx.deviceId,
      requestId: ctx.requestId,
    },
  });
});
