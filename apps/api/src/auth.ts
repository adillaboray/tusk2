import { SignJWT, jwtVerify } from "jose";
import { env } from "./env";
import { db } from "./db";

const accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export type AccessClaims = {
  sub: string;
  did: string;
  typ: "access";
};

export async function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: "argon2id" });
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return Bun.password.verify(password, hash);
}

export function hashToken(token: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(token);
  return hasher.digest("hex");
}

export async function signAccessToken(userId: string, deviceId: string): Promise<string> {
  return new SignJWT({ typ: "access", did: deviceId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${env.ACCESS_TTL_SEC}s`)
    .sign(accessKey);
}

export async function verifyAccessToken(token: string): Promise<AccessClaims> {
  const { payload } = await jwtVerify(token, accessKey);
  if (payload.typ !== "access" || typeof payload.sub !== "string" || typeof payload.did !== "string") {
    throw new Error("Invalid access token");
  }
  return { sub: payload.sub, did: payload.did, typ: "access" };
}

export function createRefreshToken(): string {
  return crypto.randomUUID() + crypto.randomUUID().replaceAll("-", "");
}

export function touchDevice(deviceId: string) {
  db.prepare("UPDATE devices SET last_seen_at = ? WHERE id = ?").run(new Date().toISOString(), deviceId);
}

export function revokeAllDevices(userId: string) {
  db.prepare("UPDATE devices SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL").run(
    new Date().toISOString(),
    userId,
  );
}

export function isDeviceActive(deviceId: string, userId: string): boolean {
  const row = db
    .prepare("SELECT id FROM devices WHERE id = ? AND user_id = ? AND revoked_at IS NULL")
    .get(deviceId, userId) as { id: string } | null;
  return !!row;
}
