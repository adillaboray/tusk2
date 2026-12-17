#!/usr/bin/env bun
/**
 * Data-plane and sync-lifecycle locks for Topology B.
 * No browser and no running API. See docs/planning/ACCEPTANCE_SYNC.md.
 *
 * D1–D13  Automerge merge, deletes, concurrent fields, hub races
 * C2      a focused document does not pull by itself (Phase C)
 * C3      visibility visible schedules a pull
 * C6      visibility hidden flushes
 * C7      pageshow schedules a pull; pagehide flushes
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Automerge from "@automerge/automerge";

const root = mkdtempSync(join(tmpdir(), "tusk2-sync-"));
process.env.DATABASE_PATH = join(root, "tusk2.sqlite");
process.env.BLOB_PATH = join(root, "blobs");
process.env.LOG_LEVEL = "error";

const { chooseDocSide } = await import("@tusk2/shared");
const { liveTaskCount, resolveDoc } = await import("@tusk2/shared/doc-merge");
const { applyTaskUpsert, rehydrateMissingTasks } = await import("../apps/web/src/lib/task-doc.ts");
const { bindSyncLifecycle } = await import("../apps/web/src/lib/sync-lifecycle.ts");
const { db } = await import("../apps/api/src/db.ts");
const { MAX_SYNC_BYTES, loadUserDoc, mergeClientDoc } = await import("../apps/api/src/sync.ts");

const now = "2026-12-17T02:00:00.000Z";
const workerPath = join(import.meta.dir, "sync-matrix-worker.mjs");
let failed = 0;

function pass(id) {
  console.log("PASS", id);
}
function fail(id, detail) {
  failed += 1;
  console.error("FAIL", id, detail ?? "");
}
function check(id, ok, detail) {
  if (ok) pass(id);
  else fail(id, detail);
}

function blank() {
  return Automerge.from({ tasks: {}, tags: {}, categories: {} });
}

function createUser(id) {
  db.prepare(
    "INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, 'x', ?)",
  ).run(id, `${id}@tusk2.dev`, now);
}

function taskProjection(userId, id) {
  return db
    .prepare("SELECT id, title, status FROM task_projections WHERE user_id = ? AND id = ?")
    .get(userId, id);
}

function tagProjection(userId, id) {
  return db.prepare("SELECT id, name FROM tag_projections WHERE user_id = ? AND id = ?").get(userId, id);
}

function fork(doc) {
  return Automerge.clone(doc);
}

function writeTask(doc, id, fields) {
  return applyTaskUpsert(
    doc,
    {
      title: fields.title,
      description: fields.description ?? "",
      status: fields.status ?? "todo",
      progress: fields.progress ?? null,
      categoryId: fields.categoryId ?? null,
      tagIds: fields.tagIds ?? [],
      attachments: fields.attachments ?? [],
    },
    fields.now ?? now,
    id,
  );
}

function tombstone(doc, id) {
  return Automerge.change(doc, (draft) => {
    const task = draft.tasks[id];
    if (!task) return;
    task.deleted = true;
    task.updatedAt = now;
  });
}

async function spawnMerge(userId, doc) {
  const proc = Bun.spawn(["bun", workerPath], {
    env: {
      ...process.env,
      DATABASE_PATH: process.env.DATABASE_PATH,
      BLOB_PATH: process.env.BLOB_PATH,
      LOG_LEVEL: "error",
      MATRIX_USER_ID: userId,
      MATRIX_DOC_B64: Buffer.from(Automerge.save(doc)).toString("base64"),
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  const stdout = await new Response(proc.stdout).text();
  const stderr = await new Response(proc.stderr).text();
  const code = await proc.exited;
  if (code !== 0) throw new Error(stderr || stdout || `worker exit ${code}`);
}

function emitter() {
  const listeners = new Map();
  return {
    visibilityState: "hidden",
    addEventListener(type, fn) {
      const list = listeners.get(type) ?? [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((item) => item !== fn),
      );
    },
    emit(type) {
      for (const fn of listeners.get(type) ?? []) fn();
    },
  };
}

function manualClock() {
  const pending = [];
  let next = 1;
  return {
    setTimeout(fn) {
      const id = next;
      next += 1;
      pending.push({ id, fn });
      return id;
    },
    clearTimeout(id) {
      const index = pending.findIndex((item) => item.id === id);
      if (index >= 0) pending.splice(index, 1);
    },
    flush() {
      const batch = pending.splice(0, pending.length);
      for (const item of batch) item.fn();
    },
    get pending() {
      return pending.length;
    },
  };
}

try {
  console.log("== sync matrix (data plane + focus lifecycle) ==");

  check(
    "policy-virgin-remote-kept",
    chooseDocSide({
      localVirgin: false,
      remoteVirgin: true,
      localLive: 2,
      remoteLive: 0,
      sharedHistory: false,
      tie: "local",
    }) === "local",
  );
  check(
    "policy-shared-merges-even-when-count-drops",
    chooseDocSide({
      localVirgin: false,
      remoteVirgin: false,
      localLive: 2,
      remoteLive: 1,
      sharedHistory: true,
      tie: "local",
    }) === "merge",
  );

  // D11 — first sync adopts the client document.
  {
    createUser("d11");
    const doc = writeTask(blank(), "a", { title: "Alpha" });
    mergeClientDoc("d11", Automerge.save(doc));
    check("D11", loadUserDoc("d11").tasks.a?.title === "Alpha" && !loadUserDoc("d11").tasks.a?.deleted);
  }

  // D1 — a virgin second device adopts the server doc and does not wipe it.
  {
    createUser("d1");
    mergeClientDoc("d1", Automerge.save(writeTask(blank(), "a", { title: "Alpha" })));
    const server = loadUserDoc("d1");
    const returned = Automerge.load(mergeClientDoc("d1", Automerge.save(blank())));
    const adopted = resolveDoc(blank(), server, "remote").doc;
    check(
      "D1",
      returned.tasks.a?.title === "Alpha" &&
        adopted.tasks.a?.title === "Alpha" &&
        loadUserDoc("d1").tasks.a?.title === "Alpha",
    );
  }

  // D2 — sequential field edits in both directions survive.
  {
    createUser("d2");
    let doc = writeTask(blank(), "a", { title: "Alpha", description: "seed", status: "todo" });
    mergeClientDoc("d2", Automerge.save(doc));
    doc = writeTask(loadUserDoc("d2"), "a", { title: "Alpha-B", description: "seed", status: "todo" });
    mergeClientDoc("d2", Automerge.save(doc));
    doc = writeTask(loadUserDoc("d2"), "a", {
      title: "Alpha-B",
      description: "seed",
      status: "doing",
      progress: 40,
    });
    mergeClientDoc("d2", Automerge.save(doc));
    const task = loadUserDoc("d2").tasks.a;
    check(
      "D2",
      task?.title === "Alpha-B" && task?.status === "doing" && task?.progress === 40,
      JSON.stringify(task && { title: task.title, status: task.status, progress: task.progress }),
    );
  }

  // D3 — concurrent edits to different fields both survive.
  {
    const base = writeTask(blank(), "a", { title: "Alpha", description: "seed", status: "todo" });
    const left = writeTask(fork(base), "a", { title: "Alpha", description: "from-a", status: "todo" });
    const right = writeTask(fork(base), "a", { title: "Alpha", description: "seed", status: "doing" });
    const merged = Automerge.merge(left, right);
    const task = merged.tasks.a;
    check(
      "D3",
      task?.description === "from-a" && task?.status === "doing",
      JSON.stringify(task && { description: task.description, status: task.status }),
    );
  }

  // D4 — deletes stick, including the last task, and tombstones are not rehydrated.
  {
    createUser("d4");
    let doc = writeTask(blank(), "a", { title: "Alpha" });
    doc = writeTask(doc, "b", { title: "Beta" });
    mergeClientDoc("d4", Automerge.save(doc));
    doc = tombstone(loadUserDoc("d4"), "b");
    mergeClientDoc("d4", Automerge.save(doc));
    const afterOne = loadUserDoc("d4");
    const repaired = rehydrateMissingTasks(afterOne, [
      {
        id: "b",
        title: "Beta",
        description: "",
        status: "todo",
        progress: null,
        categoryId: null,
        tagIds: [],
        attachments: [],
        createdAt: now,
        updatedAt: now,
      },
    ]);
    doc = tombstone(afterOne, "a");
    mergeClientDoc("d4", Automerge.save(doc));
    const afterAll = loadUserDoc("d4");
    check(
      "D4",
      afterOne.tasks.b?.deleted === true &&
        !taskProjection("d4", "b") &&
        afterOne.tasks.a?.title === "Alpha" &&
        repaired.tasks.b?.deleted === true &&
        liveTaskCount(repaired) === 1 &&
        afterAll.tasks.a?.deleted === true &&
        liveTaskCount(afterAll) === 0 &&
        !taskProjection("d4", "a"),
    );
  }

  // D5 — a peer that adds a task must not drop the other device's unpushed title edit.
  {
    createUser("d5");
    const baseSaved = writeTask(blank(), "a", { title: "Old", description: "d" });
    mergeClientDoc("d5", Automerge.save(baseSaved));
    const base = loadUserDoc("d5");
    const desktop = writeTask(fork(base), "a", { title: "New", description: "d" });
    const mobile = writeTask(fork(base), "b", { title: "From phone" });
    mergeClientDoc("d5", Automerge.save(mobile));
    const hub = loadUserDoc("d5");
    const imported = resolveDoc(desktop, hub, "remote").doc;
    mergeClientDoc("d5", Automerge.save(desktop));
    const pushed = loadUserDoc("d5");
    check(
      "D5",
      imported.tasks.a?.title === "New" &&
        imported.tasks.b?.title === "From phone" &&
        pushed.tasks.a?.title === "New" &&
        pushed.tasks.b?.title === "From phone",
      JSON.stringify({
        importedTitle: imported.tasks.a?.title,
        importedExtra: imported.tasks.b?.title,
        pushedTitle: pushed.tasks.a?.title,
        pushedExtra: pushed.tasks.b?.title,
      }),
    );
  }

  // D6 — tag create and soft-delete sync without a task-count change.
  {
    createUser("d6");
    let doc = writeTask(blank(), "a", { title: "Alpha" });
    mergeClientDoc("d6", Automerge.save(doc));
    doc = Automerge.change(loadUserDoc("d6"), (draft) => {
      draft.tags.tag1 = { name: "sync-a", deleted: false };
    });
    mergeClientDoc("d6", Automerge.save(doc));
    const created = tagProjection("d6", "tag1");
    doc = Automerge.change(loadUserDoc("d6"), (draft) => {
      const tag = draft.tags.tag1;
      if (tag) tag.deleted = true;
    });
    mergeClientDoc("d6", Automerge.save(doc));
    check(
      "D6",
      created?.name === "sync-a" &&
        !tagProjection("d6", "tag1") &&
        loadUserDoc("d6").tags.tag1?.deleted === true &&
        loadUserDoc("d6").tasks.a?.title === "Alpha",
    );
  }

  // D7 — attachment metadata rides the task. Bytes stay on the blob path.
  {
    createUser("d7");
    const hash = "ab".repeat(32);
    const doc = writeTask(blank(), "a", {
      title: "With image",
      attachments: [{ hash, name: "note.jpg", mime: "image/jpeg", size: 128 }],
    });
    mergeClientDoc("d7", Automerge.save(doc));
    const task = loadUserDoc("d7").tasks.a;
    check("D7", task?.attachments?.[0]?.hash === hash && task?.attachments?.[0]?.name === "note.jpg");
  }

  // D8 — offline forks applied in either order converge.
  {
    const seed = writeTask(blank(), "a", { title: "Alpha", description: "seed", status: "todo" });
    const run = (userId, first, second) => {
      createUser(userId);
      mergeClientDoc(userId, Automerge.save(seed));
      mergeClientDoc(userId, Automerge.save(first));
      mergeClientDoc(userId, Automerge.save(second));
      return loadUserDoc(userId).tasks.a;
    };
    const descriptionOnly = writeTask(fork(seed), "a", {
      title: "Alpha",
      description: "from-a",
      status: "todo",
    });
    const statusOnly = writeTask(fork(seed), "a", { title: "Alpha", description: "seed", status: "doing" });
    const ab = run("d8ab", descriptionOnly, statusOnly);
    const ba = run("d8ba", statusOnly, descriptionOnly);
    check(
      "D8",
      ab?.description === "from-a" &&
        ab?.status === "doing" &&
        ba?.description === "from-a" &&
        ba?.status === "doing",
      JSON.stringify({
        ab: ab && { description: ab.description, status: ab.status },
        ba: ba && { description: ba.description, status: ba.status },
      }),
    );
  }

  // D9 — overlapping pushes must not lose either field.
  {
    let ok = true;
    let detail = "";
    for (let i = 0; i < 3; i += 1) {
      const userId = `d9-${i}`;
      createUser(userId);
      const seeded = writeTask(blank(), "t1", { title: "T", description: "seed", status: "todo" });
      mergeClientDoc(userId, Automerge.save(seeded));
      const base = loadUserDoc(userId);
      const left = writeTask(fork(base), "t1", { title: "T", description: "from-a", status: "todo" });
      const right = writeTask(fork(base), "t1", { title: "T", description: "seed", status: "doing" });
      await Promise.all([spawnMerge(userId, left), spawnMerge(userId, right)]);
      const task = loadUserDoc(userId).tasks.t1;
      if (task?.description !== "from-a" || task?.status !== "doing") {
        ok = false;
        detail = `iter ${i} description=${task?.description} status=${task?.status}`;
        break;
      }
    }
    check("D9", ok, detail);
  }

  // D10 — an empty independent root must not wipe the hub. A richer fork may replace it.
  {
    createUser("d10");
    mergeClientDoc("d10", Automerge.save(writeTask(blank(), "a", { title: "Alpha" })));
    mergeClientDoc("d10", Automerge.save(blank()));
    const kept = loadUserDoc("d10").tasks.a?.title === "Alpha";
    const richer = writeTask(writeTask(blank(), "b", { title: "B" }), "c", { title: "C" });
    mergeClientDoc("d10", Automerge.save(richer));
    const replaced = loadUserDoc("d10");
    check(
      "D10",
      kept && replaced.tasks.b?.title === "B" && replaced.tasks.c?.title === "C" && !replaced.tasks.a,
    );
  }

  // D12 — a healthy shared-history merge keeps both heads. Count is not a winner.
  {
    const base = writeTask(blank(), "a", { title: "Alpha", description: "seed" });
    const left = writeTask(fork(base), "a", { title: "Alpha", description: "left" });
    const right = tombstone(writeTask(fork(base), "b", { title: "Beta" }), "a");
    const resolved = resolveDoc(left, right, "local");
    check(
      "D12",
      resolved.choice === "merge" &&
        resolved.sharedHistory &&
        Automerge.hasHeads(resolved.doc, Automerge.getHeads(left)) &&
        Automerge.hasHeads(resolved.doc, Automerge.getHeads(right)) &&
        resolved.doc.tasks.b?.title === "Beta" &&
        resolved.doc.tasks.a?.deleted === true,
    );
  }

  // D13 — oversized payload is rejected and the stored doc stays put.
  {
    createUser("d13");
    mergeClientDoc("d13", Automerge.save(writeTask(blank(), "a", { title: "Alpha" })));
    let threw = false;
    try {
      mergeClientDoc("d13", new Uint8Array(MAX_SYNC_BYTES + 1));
    } catch (err) {
      threw = err instanceof Error && err.message.includes("too large");
    }
    check("D13", threw && loadUserDoc("d13").tasks.a?.title === "Alpha");
  }

  // C2–C7 — lifecycle. No pull while the document simply stays open.
  {
    const doc = emitter();
    const win = emitter();
    const clock = manualClock();
    let pulls = 0;
    let flushes = 0;
    bindSyncLifecycle(doc, win, clock, {
      pull: () => {
        pulls += 1;
      },
      flush: () => {
        flushes += 1;
      },
    });
    check("C2", pulls === 0 && flushes === 0 && clock.pending === 0);

    doc.visibilityState = "visible";
    doc.emit("visibilitychange");
    check("C3-scheduled", pulls === 0 && clock.pending === 1);
    clock.flush();
    check("C3", pulls === 1 && flushes === 0);

    doc.visibilityState = "visible";
    doc.emit("visibilitychange");
    doc.visibilityState = "hidden";
    doc.emit("visibilitychange");
    check("C6", flushes === 1 && pulls === 1 && clock.pending === 0);

    win.emit("pageshow");
    clock.flush();
    check("C7-pageshow", pulls === 2);
    win.emit("pagehide");
    check("C7-pagehide", flushes === 2 && clock.pending === 0);
  }

  if (failed > 0) {
    console.error(`sync matrix failed (${failed})`);
    process.exitCode = 1;
  } else {
    console.log("sync matrix passed");
  }
} finally {
  db.close();
  rmSync(root, { recursive: true, force: true });
}
