import {
  authTokensSchema,
  deviceSchema,
  loginInputSchema,
  refreshInputSchema,
  registerInputSchema,
} from "@tusk2/shared";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createRefreshToken,
  hashPassword,
  hashToken,
  revokeAllDevices,
  signAccessToken,
  verifyPassword,
} from "../auth";
import { db } from "../db";
import { env } from "../env";
import { protectedProcedure, publicProcedure, router } from "../trpc";

function issueSession(userId: string, email: string, deviceName?: string) {
  const deviceId = crypto.randomUUID();
  const refreshToken = createRefreshToken();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO devices (id, user_id, name, refresh_token_hash, last_seen_at, revoked_at)
     VALUES (?, ?, ?, ?, ?, NULL)`,
  ).run(deviceId, userId, deviceName ?? "Device", hashToken(refreshToken), now);

  return (async () => {
    const accessToken = await signAccessToken(userId, deviceId);
    return {
      accessToken,
      refreshToken,
      expiresIn: env.ACCESS_TTL_SEC,
      user: { id: userId, email },
      deviceId,
    };
  })();
}

export const authRouter = router({
  register: publicProcedure
    .meta({ openapi: { method: "POST", path: "/auth/register", tags: ["auth"] } })
    .input(registerInputSchema)
    .output(authTokensSchema)
    .mutation(async ({ input }) => {
      const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(input.email);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Email already registered" });
      const id = crypto.randomUUID();
      const passwordHash = await hashPassword(input.password);
      db.prepare("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)").run(
        id,
        input.email,
        passwordHash,
        new Date().toISOString(),
      );
      return issueSession(id, input.email, input.deviceName);
    }),

  login: publicProcedure
    .meta({ openapi: { method: "POST", path: "/auth/login", tags: ["auth"] } })
    .input(loginInputSchema)
    .output(authTokensSchema)
    .mutation(async ({ input }) => {
      const user = db.prepare("SELECT id, email, password_hash FROM users WHERE email = ?").get(input.email) as
        | { id: string; email: string; password_hash: string }
        | undefined;
      if (!user || !(await verifyPassword(input.password, user.password_hash))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid credentials" });
      }
      return issueSession(user.id, user.email, input.deviceName);
    }),

  refresh: publicProcedure
    .meta({ openapi: { method: "POST", path: "/auth/refresh", tags: ["auth"] } })
    .input(refreshInputSchema)
    .output(authTokensSchema)
    .mutation(async ({ input }) => {
      const tokenHash = hashToken(input.refreshToken);
      const device = db
        .prepare(
          `SELECT d.id as device_id, d.user_id, u.email
           FROM devices d JOIN users u ON u.id = d.user_id
           WHERE d.refresh_token_hash = ? AND d.revoked_at IS NULL`,
        )
        .get(tokenHash) as { device_id: string; user_id: string; email: string } | undefined;
      if (!device) throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid refresh token" });

      const newRefresh = createRefreshToken();
      db.prepare("UPDATE devices SET refresh_token_hash = ?, last_seen_at = ? WHERE id = ?").run(
        hashToken(newRefresh),
        new Date().toISOString(),
        device.device_id,
      );
      const accessToken = await signAccessToken(device.user_id, device.device_id);
      return {
        accessToken,
        refreshToken: newRefresh,
        expiresIn: env.ACCESS_TTL_SEC,
        user: { id: device.user_id, email: device.email },
        deviceId: device.device_id,
      };
    }),

  logout: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/auth/logout", tags: ["auth"], protect: true } })
    .input(z.object({}).optional())
    .output(z.object({ ok: z.literal(true) }))
    .mutation(({ ctx }) => {
      db.prepare("UPDATE devices SET revoked_at = ? WHERE id = ?").run(new Date().toISOString(), ctx.deviceId);
      return { ok: true as const };
    }),

  logoutAll: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/auth/logout-all", tags: ["auth"], protect: true } })
    .input(z.object({}).optional())
    .output(z.object({ ok: z.literal(true) }))
    .mutation(({ ctx }) => {
      revokeAllDevices(ctx.userId);
      return { ok: true as const };
    }),

  listDevices: protectedProcedure
    .meta({ openapi: { method: "GET", path: "/auth/devices", tags: ["auth"], protect: true } })
    .input(z.void())
    .output(z.array(deviceSchema))
    .query(({ ctx }) => {
      const rows = db
        .prepare(
          `SELECT id, name, last_seen_at as lastSeenAt, revoked_at as revokedAt
           FROM devices WHERE user_id = ? ORDER BY last_seen_at DESC`,
        )
        .all(ctx.userId) as Array<{
        id: string;
        name: string;
        lastSeenAt: string;
        revokedAt: string | null;
      }>;
      return rows;
    }),
});
