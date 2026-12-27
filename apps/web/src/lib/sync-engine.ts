import {
  ensureDocIncludesLocalTasks,
  exportDocBytes,
  getSyncStatus,
  importMergedRemote,
  setSyncRequestHandler,
  setSyncStatus,
} from "./doc-store";
import { listDocTasks } from "./doc-store";
import { notifyIfListChanged } from "./store-freshness";
import { bindSyncLifecycle } from "./sync-lifecycle";

export type SyncEnginePorts = {
  getOnline: () => boolean;
  getAccessToken: () => Promise<string | null>;
  flushBlobs: () => Promise<void>;
  pushPull: (messageBase64: string) => Promise<{ messageBase64?: string }>;
  notifyError: (message: string) => void;
};

let ports: SyncEnginePorts | null = null;
let syncInFlight: Promise<void> | null = null;
let dirtyWhileInFlight = false;
let onlineWired = false;

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Queue a sync pass; coalesces overlapping calls onto one in-flight run. */
export function schedule() {
  if (syncInFlight) {
    dirtyWhileInFlight = true;
    return;
  }
  void syncNow();
}

export async function syncNow(opts?: { quiet?: boolean }) {
  const quiet = opts?.quiet !== false;
  if (!ports) {
    setSyncStatus("offline");
    return;
  }
  if (syncInFlight) {
    dirtyWhileInFlight = true;
    return syncInFlight;
  }

  const p = ports;
  syncInFlight = (async () => {
    if (!p.getOnline()) {
      setSyncStatus("offline");
      return;
    }
    const token = await p.getAccessToken();
    if (!token) {
      // Local edits still work; sync requires sign-in.
      setSyncStatus("offline");
      return;
    }
    setSyncStatus("pending");
    try {
      const before = quiet ? listDocTasks() : [];
      await p.flushBlobs();
      await ensureDocIncludesLocalTasks();
      const messageBase64 = bytesToBase64(exportDocBytes());
      const res = await p.pushPull(messageBase64);
      if (res.messageBase64) {
        await importMergedRemote(base64ToBytes(res.messageBase64));
      }
      setSyncStatus("synced");
      if (quiet) await notifyIfListChanged(before);
    } catch (err) {
      console.warn("sync failed", err);
      setSyncStatus("error");
      const message = err instanceof Error ? err.message : "Sync failed";
      p.notifyError(
        message.includes("Unauthorized") || message.includes("401")
          ? "Session expired — sign in again to sync"
          : `Sync failed: ${message}`,
      );
    }
  })().finally(() => {
    syncInFlight = null;
    if (dirtyWhileInFlight) {
      dirtyWhileInFlight = false;
      void syncNow();
    }
  });

  return syncInFlight;
}

/**
 * Wire hub/blob/auth/toast adapters and DocStore → schedule hook.
 * Call once from boot (grill D1).
 */
export function initSyncEngine(next: SyncEnginePorts) {
  ports = next;
  setSyncRequestHandler(() => schedule());

  if (typeof window !== "undefined" && !onlineWired) {
    onlineWired = true;
    window.addEventListener("online", () => {
      void syncNow();
    });
    window.addEventListener("offline", () => setSyncStatus("offline"));
    bindSyncLifecycle(
      document,
      window,
      {
        setTimeout: (fn, ms) => window.setTimeout(fn, ms),
        clearTimeout: (id) => {
          window.clearTimeout(id as number);
        },
      },
      {
        pull: () => {
          void syncNow();
        },
        flush: () => {
          const status = getSyncStatus();
          if (status === "pending" || status === "error") void syncNow();
        },
      },
    );
  }
}
