/**
 * Thin façade (grill A1): stable import path for app UI.
 * Implementation lives in doc-store + sync-engine.
 */
export {
  type SyncStatus,
  getSyncStatus,
  initCrdtStore,
  hasPersistedDoc,
  isLocalStoreVirgin,
  listDocTasks,
  rehydrateFromPeer,
  removeCategory,
  removeTag,
  removeTask,
  renameCategory,
  renameTag,
  subscribeStore,
  upsertCategory,
  upsertTag,
  upsertTask,
} from "./doc-store";

export { syncNow } from "./sync-engine";
