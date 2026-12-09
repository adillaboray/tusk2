import pino from "pino";
import { env } from "./env";

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: ["password", "refreshToken", "accessToken", "req.headers.authorization"],
    remove: true,
  },
  base: { service: "tusk2-api" },
});

export function hashId(id: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(id);
  return hasher.digest("hex").slice(0, 12);
}
