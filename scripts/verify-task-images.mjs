#!/usr/bin/env bun
/**
 * Verifies task CRUD + image blobs against a live API:
 * create / update / delete with attachments, plus deferred blob upload (offline→sync).
 */
import * as Automerge from "@automerge/automerge";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";

const API_URL = process.env.API_URL ?? "http://localhost:3001";
const BLOB_DIR = process.env.BLOB_DIR ?? join(import.meta.dir, "../apps/api/data/blobs");
const SKIP_BLOB_DISK =
  process.env.SKIP_BLOB_DISK_CHECK === "1" ||
  (!API_URL.includes("localhost") && !API_URL.includes("127.0.0.1"));

const PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const PNG2_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function fail(msg) {
  console.error("FAIL ", msg);
  process.exit(1);
}
function pass(msg) {
  console.log("PASS ", msg);
}

function pngBytes(b64) {
  return Buffer.from(b64, "base64");
}
function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}
function now() {
  return new Date().toISOString();
}

async function register() {
  const email = `verify-img-${Date.now()}@tusk2.dev`;
  const res = await fetch(`${API_URL}/trpc/auth.register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email,
      password: "password12345",
      deviceName: "verify-script",
    }),
  });
  const json = await res.json();
  const token = json?.result?.data?.accessToken;
  if (!token) fail(`register: ${JSON.stringify(json)}`);
  pass(`register ${email}`);
  return { token, email };
}

async function putBlob(token, bytes, name, mime = "image/png") {
  const hash = sha256(bytes);
  const res = await fetch(`${API_URL}/blobs/${hash}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": mime,
      "x-file-name": encodeURIComponent(name),
    },
    body: bytes,
  });
  const text = await res.text();
  if (!res.ok) fail(`PUT blob ${hash}: ${res.status} ${text}`);
  if (SKIP_BLOB_DISK) {
    const get = await getBlob(token, hash);
    if (!get.ok) fail(`blob not readable via API after PUT: ${hash} (${get.status})`);
  } else if (!existsSync(join(BLOB_DIR, hash))) {
    fail(`blob file missing on disk: ${hash}`);
  }
  pass(`PUT blob ${name} → ${hash.slice(0, 12)}…`);
  return { hash, name, mime, size: bytes.length };
}

async function pushPull(token, doc) {
  const saved = Automerge.save(doc);
  const messageBase64 = Buffer.from(saved).toString("base64");
  const res = await fetch(`${API_URL}/trpc/sync.pushPull`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ messageBase64 }),
  });
  const json = await res.json();
  if (!res.ok || json?.error) fail(`sync.pushPull: ${res.status} ${JSON.stringify(json)}`);
  const remoteB64 = json?.result?.data?.messageBase64;
  if (!remoteB64) fail(`sync.pushPull missing messageBase64: ${JSON.stringify(json)}`);
  const remoteBytes = new Uint8Array(Buffer.from(remoteB64, "base64"));
  const remote = Automerge.load(remoteBytes);
  return Automerge.merge(doc, remote);
}

async function listTasks(token) {
  const input = encodeURIComponent(JSON.stringify({ json: { page: 1, pageSize: 50 } }));
  const res = await fetch(`${API_URL}/trpc/tasks.list?input=${input}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json();
  if (json?.error) fail(`tasks.list error: ${JSON.stringify(json.error)}`);
  const items = json?.result?.data?.items;
  if (!Array.isArray(items)) fail(`tasks.list bad shape: ${JSON.stringify(json)}`);
  return items;
}

async function getBlob(token, hash) {
  return fetch(`${API_URL}/blobs/${hash}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

function emptyDoc() {
  return Automerge.from({ tasks: {}, tags: {}, categories: {} });
}

/** Minimal valid JPEG with unique trailing fill before EOI — unique hash each run */
function uniqueJpeg() {
  const n = Date.now() % 200;
  const body = Buffer.alloc(4 + n);
  body[0] = 0xff;
  body[1] = 0xd8;
  for (let i = 2; i < body.length - 2; i++) body[i] = i & 0xff;
  body[body.length - 2] = 0xff;
  body[body.length - 1] = 0xd9;
  return body;
}

async function main() {
  console.log("== verify task CRUD + images ==");
  console.log(`API=${API_URL}`);

  const { token } = await register();
  let doc = emptyDoc();
  const taskId = crypto.randomUUID();

  // --- 1) CREATE with image ---
  const att1 = await putBlob(token, pngBytes(PNG_B64), "create.png");
  const t0 = now();
  doc = Automerge.change(doc, (d) => {
    d.tasks[taskId] = {
      title: "Verify create with image",
      description: "create",
      status: "todo",
      progress: 0,
      categoryId: null,
      tagIds: [],
      attachments: [att1],
      createdAt: t0,
      updatedAt: t0,
      deleted: false,
    };
  });
  doc = await pushPull(token, doc);
  let items = await listTasks(token);
  let task = items.find((t) => t.id === taskId);
  if (!task) fail("create: task missing from projections");
  if ((task.attachments ?? []).length !== 1 || task.attachments[0].hash !== att1.hash) {
    fail(`create: attachments not in projection: ${JSON.stringify(task.attachments)}`);
  }
  if (!(await getBlob(token, att1.hash)).ok) fail("create: GET blob failed");
  pass("CREATE task + image → projection + blob readable");

  // --- 2) UPDATE: add second image ---
  const att2 = await putBlob(token, pngBytes(PNG2_B64), "update.png");
  const t1 = now();
  doc = Automerge.change(doc, (d) => {
    const t = d.tasks[taskId];
    t.title = "Verify update with images";
    t.status = "doing";
    t.progress = 40;
    t.updatedAt = t1;
    // Replace attachments list field-by-field (Automerge-safe)
    while (t.attachments.length > 0) t.attachments.pop();
    t.attachments.push(att1);
    t.attachments.push(att2);
  });
  doc = await pushPull(token, doc);
  items = await listTasks(token);
  task = items.find((t) => t.id === taskId);
  if (!task || task.title !== "Verify update with images") fail("update: title not projected");
  if ((task.attachments ?? []).length !== 2) {
    fail(`update: expected 2 attachments, got ${JSON.stringify(task.attachments)}`);
  }
  if (!(await getBlob(token, att2.hash)).ok) fail("update: GET new blob failed");
  pass("UPDATE task + add image → projection + blob readable");

  // --- 3) UPDATE: remove one attachment meta ---
  const t2 = now();
  doc = Automerge.change(doc, (d) => {
    const t = d.tasks[taskId];
    t.updatedAt = t2;
    while (t.attachments.length > 0) t.attachments.pop();
    t.attachments.push(att2);
  });
  doc = await pushPull(token, doc);
  items = await listTasks(token);
  task = items.find((t) => t.id === taskId);
  if ((task.attachments ?? []).length !== 1 || task.attachments[0].hash !== att2.hash) {
    fail(`detach: ${JSON.stringify(task.attachments)}`);
  }
  pass("UPDATE remove attachment meta from task");

  // --- 4) OFFLINE→SYNC: meta first, blob later ---
  const deferredBody = uniqueJpeg();
  const deferred = {
    hash: sha256(deferredBody),
    name: "deferred.jpg",
    mime: "image/jpeg",
    size: deferredBody.length,
  };
  const offlineTaskId = crypto.randomUUID();
  const t3 = now();
  doc = Automerge.change(doc, (d) => {
    d.tasks[offlineTaskId] = {
      title: "Offline then sync with image",
      description: "meta synced before bytes",
      status: "todo",
      progress: null,
      categoryId: null,
      tagIds: [],
      attachments: [deferred],
      createdAt: t3,
      updatedAt: t3,
      deleted: false,
    };
  });
  doc = await pushPull(token, doc);
  items = await listTasks(token);
  task = items.find((t) => t.id === offlineTaskId);
  if (!task || task.attachments?.[0]?.hash !== deferred.hash) {
    fail("offline-sim: meta not projected before blob upload");
  }
  if ((await getBlob(token, deferred.hash)).ok) {
    fail("offline-sim: blob should be missing before flush");
  }
  pass("OFFLINE-SIM: task+attachment meta synced while blob still pending");

  const putRes = await putBlob(token, deferredBody, deferred.name, "image/jpeg");
  if (putRes.hash !== deferred.hash) fail("offline-sim: hash mismatch on flush");
  if (!(await getBlob(token, deferred.hash)).ok) fail("offline-sim: blob missing after flush");
  pass("OFFLINE-SIM: reconnect flush uploads blob → GET ok");

  // --- 5) DELETE tasks ---
  const t4 = now();
  doc = Automerge.change(doc, (d) => {
    d.tasks[taskId].deleted = true;
    d.tasks[taskId].updatedAt = t4;
    d.tasks[offlineTaskId].deleted = true;
    d.tasks[offlineTaskId].updatedAt = t4;
  });
  doc = await pushPull(token, doc);
  items = await listTasks(token);
  if (items.some((t) => t.id === taskId || t.id === offlineTaskId)) {
    fail("delete: tasks still in projections");
  }
  pass("DELETE tasks → removed from projections");

  const orphan = await getBlob(token, att2.hash);
  if (orphan.ok) {
    pass("NOTE: blob bytes remain after task delete (MVP: no blob GC)");
  } else {
    pass("blob cleaned after delete");
  }

  // --- 6) CORS ---
  const opt = await fetch(`${API_URL}/blobs/${att2.hash}`, {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:5173",
      "Access-Control-Request-Method": "PUT",
      "Access-Control-Request-Headers": "authorization,content-type,x-file-name",
    },
  });
  const allow = (opt.headers.get("access-control-allow-headers") || "").toLowerCase();
  if (!allow.includes("x-file-name")) fail(`CORS missing x-file-name: ${allow}`);
  pass("CORS allows x-file-name for browser uploads");

  // --- 7) Client offline contract (code-level assertions) ---
  // prepareAttachment queues IDB when offline; syncNow no-ops offline; online event → syncNow → flush
  const blobsSrc = await Bun.file(join(import.meta.dir, "../apps/web/src/lib/blobs.ts")).text();
  const syncSrc = await Bun.file(join(import.meta.dir, "../apps/web/src/lib/sync-engine.ts")).text();
  const mainSrc = await Bun.file(join(import.meta.dir, "../apps/web/src/main.tsx")).text();
  if (!blobsSrc.includes("PENDING_BLOBS_KEY") || !blobsSrc.includes("flushPendingBlobUploads")) {
    fail("client missing pending blob queue");
  }
  if (!syncSrc.includes("await p.flushBlobs()")) {
    fail("syncNow does not flush pending blobs first (sync-engine)");
  }
  if (!mainSrc.includes("flushPendingBlobUploads")) {
    fail("main boot missing flushBlobs → flushPendingBlobUploads wiring");
  }
  if (!syncSrc.includes('addEventListener("online"')) {
    fail("missing online→syncNow hook (sync-engine)");
  }
  if (!syncSrc.includes("!p.getOnline()")) {
    fail("syncNow missing offline short-circuit");
  }
  pass("CLIENT: offline queue + syncNow flush + online hook present");

  console.log("ALL VERIFY CHECKS PASSED");
}

if (import.meta.main) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
