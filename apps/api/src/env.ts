import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(3001),
  DATABASE_PATH: z.string().default("./data/tusk2.sqlite"),
  BLOB_PATH: z.string().default("./data/blobs"),
  JWT_ACCESS_SECRET: z.string().min(16).default("dev-access-secret-change-me!!"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev-refresh-secret-change-me!"),
  LOG_LEVEL: z.string().default("info"),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
  ACCESS_TTL_SEC: z.coerce.number().default(900),
  REFRESH_TTL_SEC: z.coerce.number().default(60 * 60 * 24 * 30),
});

export const env = envSchema.parse(process.env);
