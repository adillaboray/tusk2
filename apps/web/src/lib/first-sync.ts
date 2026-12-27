import { loadSession } from "./auth-store";
import { hasPersistedDoc, isLocalStoreVirgin } from "./doc-store";
import { startFirstSyncGate } from "./first-sync-gate";

/**
 * Splash only for a signed-in, online, virgin device that still needs to adopt
 * the account doc. A persisted doc means this browser already synced or edited,
 * even if the account currently has zero live tasks.
 */
export async function maybeStartFirstSyncGate() {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  const session = await loadSession();
  if (!session.user) return false;
  if (await hasPersistedDoc()) return false;
  if (!isLocalStoreVirgin()) return false;
  startFirstSyncGate();
  return true;
}
