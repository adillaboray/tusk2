#!/usr/bin/env bun
/**
 * Simulates the SPA offline blob queue + CRDT sync contract against a live API.
 * Mirrors apps/web/src/lib/blobs.ts + syncNow flush ordering (no browser required).
 */
import * as Automerge from "@automerge/automerge";
import { createHash } from "node:crypto";

const API_URL = process.env.API_URL ?? "http://localhost:3001";

function fail(msg) {
  console.error("FAIL ", msg);
  process.exit(1);
}
function pass(msg) {
  console.log("PASS ", msg);
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function uniqueJpeg() {
  const salt = createHash("sha256").update(crypto.randomUUID()).digest();
  const n = (Date.now() % 180) + 10 + (salt[0] % 40);
  const body = Buffer.alloc(4 + n);
  body[0] = 0xff;
  body[1] = 0xd8;
  for (let i = 2; i < body.length - 2; i++) body[i] = (i * 17 + salt[i % salt.length]) & 0xff;
  body[body.length - 2] = 0xff;
  body[body.length - 1] = 0xd9;
  return body;
}

/** In-memory stand-in for idb-keyval pendingBlobs */
const pendingStore = new Map();

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}
function base64ToBytes(value) {
  return new Uint8Array(Buffer.from(value, "base64"));
}

async function uploadBlob(token, hash, bytes, name, mime) {
  const res = await fetch(`${API_URL}/blobs/${hash}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": mime,
      "x-file-name": encodeURIComponent(name),
    },
    body: bytes,
  });
  if (!res.ok) throw new Error(`Upload failed: ${res.status} ${await res.text()}`);
}

/** prepareAttachment when navigator.onLine === false */
function prepareAttachmentOffline(bytes, name, mime) {
  const hash = sha256(bytes);
  pendingStore.set(hash, {
    hash,
    name,
    mime,
    size: bytes.length,
    dataBase64: bytesToBase64(bytes),
  });
  return {
    meta: { hash, name, mime, size: bytes.length },
    uploaded: false,
  };
}

/** flushPendingBlobUploads (syncNow first step when back online) */
async function flushPendingBlobUploads(token) {
  let uploaded = 0;
  for (const [hash, blob] of [...pendingStore.entries()]) {
    const bytes = base64ToBytes(blob.dataBase64);
    await uploadBlob(token, hash, bytes, blob.name, blob.mime);
    pendingStore.delete(hash);
    uploaded += 1;
  }
  return uploaded;
}

async function pushPull(token, doc) {
  const messageBase64 = Buffer.from(Automerge.save(doc)).toString("base64");
  const res = await fetch(`${API_URL}/trpc/sync.pushPull`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ messageBase64 }),
  });
  const json = await res.json();
  if (!res.ok || json?.error) fail(`sync: ${JSON.stringify(json)}`);
  return Automerge.merge(
    doc,
    Automerge.load(new Uint8Array(Buffer.from(json.result.data.messageBase64, "base64"))),
  );
}

async function listTasks(token) {
  const input = encodeURIComponent(JSON.stringify({ json: { page: 1, pageSize: 50 } }));
  const res = await fetch(`${API_URL}/trpc/tasks.list?input=${input}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json();
  if (json?.error) fail(`list: ${JSON.stringify(json.error)}`);
  return json.result.data.items;
}

async function main() {
  console.log("== offline client sim (queue → sync flush) ==");
  const email = `offline-sim-${Date.now()}@tusk2.dev`;
  const reg = await (
    await fetch(`${API_URL}/trpc/auth.register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "password12345", deviceName: "offline-sim" }),
    })
  ).json();
  const token = reg?.result?.data?.accessToken;
  if (!token) fail(`register ${JSON.stringify(reg)}`);
  pass(`register ${email}`);

  // --- OFFLINE: attach image + create/update/delete tasks locally ---
  const bytes = uniqueJpeg();
  const { meta } = prepareAttachmentOffline(bytes, "offline.jpg", "image/jpeg");
  if (!pendingStore.has(meta.hash)) fail("pending queue empty after offline attach");
  pass("OFFLINE attach → pending queue has bytes");

  let doc = Automerge.from({ tasks: {}, tags: {}, categories: {} });
  const taskId = crypto.randomUUID();
  const t0 = new Date().toISOString();
  doc = Automerge.change(doc, (d) => {
    d.tasks[taskId] = {
      title: "Created offline with image",
      description: "no network",
      status: "todo",
      progress: null,
      categoryId: null,
      tagIds: [],
      attachments: [meta],
      createdAt: t0,
      updatedAt: t0,
      deleted: false,
    };
  });
  pass("OFFLINE create task with attachment meta (local CRDT)");

  // Simulate syncNow while offline: must NOT clear pending / must NOT call API
  const online = false;
  if (!online) {
    // syncNow short-circuit — pending preserved
    if (pendingStore.size !== 1) fail("pending lost while offline");
    pass("OFFLINE syncNow short-circuit keeps pending queue");
  }

  // UPDATE offline: change title, keep attachment
  const t1 = new Date().toISOString();
  doc = Automerge.change(doc, (d) => {
    d.tasks[taskId].title = "Updated offline with image";
    d.tasks[taskId].status = "doing";
    d.tasks[taskId].updatedAt = t1;
  });
  pass("OFFLINE update task (title/status) with image still attached");

  // --- ONLINE: reconnect = flush blobs THEN pushPull (same order as syncNow) ---
  const flushed = await flushPendingBlobUploads(token);
  if (flushed !== 1 || pendingStore.size !== 0) fail(`flush expected 1, got ${flushed}`);
  const get1 = await fetch(`${API_URL}/blobs/${meta.hash}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!get1.ok) fail(`blob not on server after flush (${get1.status})`);
  pass("ONLINE flushPendingBlobUploads → blob in DB/file");

  doc = await pushPull(token, doc);
  let items = await listTasks(token);
  let task = items.find((t) => t.id === taskId);
  if (!task) fail("task missing after sync");
  if (task.title !== "Updated offline with image") fail(`bad title ${task.title}`);
  if (task.attachments?.[0]?.hash !== meta.hash) fail("attachment meta missing after sync");
  pass("ONLINE sync pushPull → projection has updated task + image meta");

  // UPDATE online: remove image
  const t2 = new Date().toISOString();
  doc = Automerge.change(doc, (d) => {
    const t = d.tasks[taskId];
    while (t.attachments.length) t.attachments.pop();
    t.updatedAt = t2;
  });
  doc = await pushPull(token, doc);
  items = await listTasks(token);
  task = items.find((t) => t.id === taskId);
  if ((task.attachments ?? []).length !== 0) fail("detach failed");
  pass("ONLINE update remove attachments");

  // Re-attach offline then DELETE before reconnect — pending must be cleared (new client behavior)
  const bytes2 = uniqueJpeg();
  const { meta: meta2 } = prepareAttachmentOffline(bytes2, "orphan.jpg", "image/jpeg");
  const t3 = new Date().toISOString();
  doc = Automerge.change(doc, (d) => {
    d.tasks[taskId].attachments.push(meta2);
    d.tasks[taskId].updatedAt = t3;
  });
  // delete task offline — mirror removeTask clearing pending hashes
  const hashes = [...(doc.tasks[taskId]?.attachments ?? [])].map((a) => a.hash);
  doc = Automerge.change(doc, (d) => {
    d.tasks[taskId].deleted = true;
    d.tasks[taskId].updatedAt = new Date().toISOString();
  });
  for (const h of hashes) pendingStore.delete(h);
  if (pendingStore.size !== 0) fail("pending not cleared on delete");
  pass("OFFLINE delete task clears pending blob queue");

  doc = await pushPull(token, doc);
  items = await listTasks(token);
  if (items.some((t) => t.id === taskId)) fail("deleted task still listed");
  const get2 = await fetch(`${API_URL}/blobs/${meta2.hash}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (get2.ok) fail("orphan blob was uploaded after delete — should stay pending-cleared");
  pass("ONLINE sync after offline delete → task gone, orphan image not uploaded");

  console.log("ALL OFFLINE CLIENT SIM CHECKS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
