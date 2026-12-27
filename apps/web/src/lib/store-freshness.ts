import { listDocTasks, rehydrateFromPeer } from "./doc-store";
import { isFirstSyncBlocking } from "./first-sync-gate";
import { notifyRemoteListChange } from "./freshness-notify";
import { changedTaskIds } from "./list-fingerprint";

export async function applyPeerStoreChange() {
  // Compare this tab's in-memory doc. IndexedDB is shared, so a peer write
  // can already have updated projections before this handler runs.
  const before = listDocTasks();
  await rehydrateFromPeer();
  if (isFirstSyncBlocking()) return;
  notifyRemoteListChange(changedTaskIds(before, listDocTasks()));
}

export async function notifyIfListChanged(before: ReturnType<typeof listDocTasks>) {
  if (isFirstSyncBlocking()) return;
  notifyRemoteListChange(changedTaskIds(before, listDocTasks()));
}
