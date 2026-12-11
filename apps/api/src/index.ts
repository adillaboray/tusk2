import { trpcServer } from "@hono/trpc-server";
import {
  ALLOWED_IMAGE_MIMES,
  APP_AUTH_MODEL,
  APP_NAME,
  APP_PHASE,
  APP_SYNC_TRANSPORT,
  APP_TOPOLOGY,
  APP_VERSION,
  MAX_ATTACHMENT_BYTES,
} from "@tusk2/shared";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { createMiddleware } from "hono/factory";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateOpenApiDocument } from "trpc-to-openapi";
import { isDeviceActive, verifyAccessToken } from "./auth";
import { db } from "./db";
import { env } from "./env";
import { hashId, logger } from "./logger";
import { appRouter } from "./root";
import { createContextFromRequest } from "./trpc";

mkdirSync(env.BLOB_PATH, { recursive: true });

const app = new Hono();

app.use(
  "*",
  cors({
    origin: env.WEB_ORIGIN,
    // Browser PUT /blobs/:hash sends x-file-name; omitting it fails CORS preflight
    // so attachment meta syncs but blobs table/files stay empty.
    allowHeaders: ["Content-Type", "Authorization", "x-request-id", "x-file-name"],
    allowMethods: ["GET", "POST", "PUT", "OPTIONS"],
    credentials: true,
  }),
);

const requestLog = createMiddleware(async (c, next) => {
  const started = Date.now();
  const requestId = c.req.header("x-request-id") ?? crypto.randomUUID();
  c.header("x-request-id", requestId);
  await next();
  logger.info({
    requestId,
    route: c.req.path,
    method: c.req.method,
    status: c.res.status,
    durationMs: Date.now() - started,
  });
});

app.use("*", requestLog);

app.get("/", (c) =>
  c.json({
    service: "tusk2-api",
    name: APP_NAME,
    version: APP_VERSION,
    topology: APP_TOPOLOGY,
    ok: true,
    docs: {
      health: "/health",
      openapi: "/openapi.json",
      trpc: "/trpc",
      blobs: "/blobs/:hash",
    },
  }),
);

app.get("/health", (c) =>
  c.json({
    ok: true,
    service: "tusk2-api",
    name: APP_NAME,
    version: APP_VERSION,
    topology: APP_TOPOLOGY,
    auth: APP_AUTH_MODEL,
    sync: APP_SYNC_TRANSPORT,
    phase: APP_PHASE,
  }),
);

const openApiDocument = generateOpenApiDocument(appRouter, {
  title: "Tusk2 API",
  description: "Local-first task manager API (tRPC + OpenAPI)",
  version: APP_VERSION,
  baseUrl: `http://localhost:${env.PORT}`,
  docsUrl: "https://github.com/local/tusk2",
  securitySchemes: {
    Authorization: {
      type: "http",
      scheme: "bearer",
    },
  },
});

app.get("/openapi.json", (c) => c.json(openApiDocument));

app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, c) => createContextFromRequest(c.req.raw),
  }),
);

async function requireUser(c: { req: { header: (n: string) => string | undefined } }) {
  const auth = c.req.header("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  try {
    const claims = await verifyAccessToken(auth.slice(7));
    if (!isDeviceActive(claims.did, claims.sub)) return null;
    return claims;
  } catch {
    return null;
  }
}

app.put("/blobs/:hash", async (c) => {
  const claims = await requireUser(c);
  if (!claims) return c.json({ error: "unauthorized" }, 401);

  const hash = c.req.param("hash");
  const mime = c.req.header("content-type") ?? "";
  if (!(ALLOWED_IMAGE_MIMES as readonly string[]).includes(mime)) {
    return c.json({ error: "mime_not_allowed" }, 400);
  }

  const body = Buffer.from(await c.req.arrayBuffer());
  if (body.byteLength === 0 || body.byteLength > MAX_ATTACHMENT_BYTES) {
    return c.json({ error: "invalid_size" }, 400);
  }

  const digest = new Bun.CryptoHasher("sha256");
  digest.update(body);
  const actual = digest.digest("hex");
  if (actual !== hash) {
    return c.json({ error: "hash_mismatch" }, 400);
  }

  // magic-byte sniff
  const isJpeg = body[0] === 0xff && body[1] === 0xd8;
  const isPng = body[0] === 0x89 && body[1] === 0x50 && body[2] === 0x4e && body[3] === 0x47;
  const isWebp = body[0] === 0x52 && body[1] === 0x49 && body[2] === 0x46 && body[3] === 0x46;
  if (!isJpeg && !isPng && !isWebp) {
    return c.json({ error: "invalid_image" }, 400);
  }

  const path = join(env.BLOB_PATH, hash);
  writeFileSync(path, body);
  const rawName = c.req.header("x-file-name") ?? "image";
  let name = rawName;
  try {
    name = decodeURIComponent(rawName);
  } catch {
    // keep raw header value
  }
  name = name.slice(0, 255) || "image";
  db.prepare(
    `INSERT INTO blobs (hash, user_id, mime, size, name, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, hash) DO UPDATE SET mime = excluded.mime, size = excluded.size, name = excluded.name`,
  ).run(hash, claims.sub, mime, body.byteLength, name, new Date().toISOString());

  logger.info({
    msg: "blob_uploaded",
    userIdHash: hashId(claims.sub),
    size: body.byteLength,
  });

  return c.json({ ok: true, hash });
});

app.get("/blobs/:hash", async (c) => {
  const claims = await requireUser(c);
  if (!claims) return c.json({ error: "unauthorized" }, 401);

  const hash = c.req.param("hash");
  const row = db
    .prepare("SELECT mime, name FROM blobs WHERE user_id = ? AND hash = ?")
    .get(claims.sub, hash) as { mime: string; name: string } | null;
  if (!row) return c.json({ error: "not_found" }, 404);

  const path = join(env.BLOB_PATH, hash);
  if (!existsSync(path)) return c.json({ error: "missing_file" }, 404);

  const file = Bun.file(path);
  return new Response(file, {
    headers: {
      "Content-Type": row.mime,
      "Content-Disposition": `inline; filename="${row.name.replaceAll('"', "")}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

logger.info({ msg: "api_listen", port: env.PORT, origin: env.WEB_ORIGIN });
export default {
  port: env.PORT,
  fetch: app.fetch,
};
