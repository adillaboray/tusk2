#!/usr/bin/env bun
/**
 * Phase A locks: BroadcastChannel message, list fingerprint, first-sync gate.
 * No browser UI and no running API.
 */
import { changedTaskIds, fingerprintTasks } from "../apps/web/src/lib/list-fingerprint.ts";
import {
  dismissFirstSyncGate,
  isFirstSyncBlocking,
  startFirstSyncGate,
} from "../apps/web/src/lib/first-sync-gate.ts";
import { bindStoreBroadcast, publishStoreChanged } from "../apps/web/src/lib/store-broadcast.ts";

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

function task( partial ) {
  return {
    id: "a",
    title: "Alpha",
    description: "",
    status: "todo",
    progress: 0,
    categoryId: null,
    tagIds: [],
    attachments: [],
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
    ...partial,
  };
}

{
  const before = [task({})];
  const after = [task({ title: "Alpha-B", updatedAt: "2026-12-27T01:00:00.000Z" })];
  check("fingerprint-same", fingerprintTasks(before) === fingerprintTasks([task({})]));
  check("changed-ids", changedTaskIds(before, after).join() === "a");
  check("changed-ids-delete", changedTaskIds(before, []).join() === "a");
  check("changed-ids-noop", changedTaskIds(before, [task({})]).length === 0);
}

{
  dismissFirstSyncGate();
  check("gate-idle", isFirstSyncBlocking() === false);
  startFirstSyncGate(50);
  check("gate-on", isFirstSyncBlocking() === true);
  dismissFirstSyncGate();
  check("gate-dismiss", isFirstSyncBlocking() === false);
  startFirstSyncGate(30);
  await new Promise((resolve) => setTimeout(resolve, 60));
  check("gate-timeout", isFirstSyncBlocking() === false);
}

{
  if (typeof BroadcastChannel === "undefined") {
    fail("broadcast-available", "BroadcastChannel missing");
  } else {
    let received = 0;
    const unbind = bindStoreBroadcast(() => {
      received += 1;
    });
    publishStoreChanged();
    await new Promise((resolve) => setTimeout(resolve, 30));
    // Same context may not echo; a second channel models the peer tab.
    const peer = new BroadcastChannel("tusk2");
    const peerGot = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 200);
      peer.onmessage = (event) => {
        clearTimeout(timer);
        resolve(event.data?.type === "store-changed");
      };
      publishStoreChanged();
    });
    peer.close();
    unbind();
    check("broadcast-peer", peerGot === true, `received=${received}`);
  }
}

if (failed > 0) {
  console.error(`phase A verify failed (${failed})`);
  process.exitCode = 1;
} else {
  console.log("phase A verify passed");
}
