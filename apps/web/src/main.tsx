import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster, toast } from "@tusk2/ui";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ensureAccessToken, trpc } from "./lib/api";
import { flushPendingBlobUploads } from "./lib/blobs";
import { getSyncStatus, initCrdtStore, subscribeStore, syncNow } from "./lib/crdt-store";
import { maybeStartFirstSyncGate } from "./lib/first-sync";
import { dismissFirstSyncGate, isFirstSyncBlocking } from "./lib/first-sync-gate";
import { setFreshnessToastHandler } from "./lib/freshness-notify";
import { applyPeerStoreChange } from "./lib/store-freshness";
import { bindStoreBroadcast } from "./lib/store-broadcast";
import { initSyncEngine } from "./lib/sync-engine";
import { router } from "./router";
import "./styles.css";

async function boot() {
  const root = document.getElementById("root");
  if (!root) throw new Error("Missing #root");

  // Grill D1: toast adapter lives at boot, not inside DocStore.
  initSyncEngine({
    getOnline: () => navigator.onLine,
    getAccessToken: () => ensureAccessToken(),
    flushBlobs: async () => {
      await flushPendingBlobUploads();
    },
    pushPull: (messageBase64) => trpc.sync.pushPull.mutate({ messageBase64 }),
    notifyError: (message) => {
      toast.error(message);
    },
  });
  setFreshnessToastHandler((message) => {
    toast.message(message);
  });

  try {
    await ensureAccessToken();
    await initCrdtStore();
    bindStoreBroadcast(() => {
      void applyPeerStoreChange();
    });
    await maybeStartFirstSyncGate();
  } catch (err) {
    console.error(err);
    dismissFirstSyncGate();
    bindStoreBroadcast(() => {
      void applyPeerStoreChange();
    });
    // Still mount UI; toast after render.
    queueMicrotask(() => {
      toast.error(err instanceof Error ? err.message : "Failed to init local store");
    });
  }

  subscribeStore(() => {
    if (!isFirstSyncBlocking()) return;
    const status = getSyncStatus();
    // subscribeStore does not fire on attach, so the boot "offline" status
    // cannot dismiss the splash before sync starts.
    if (status === "synced" || status === "error" || status === "offline") {
      dismissFirstSyncGate();
    }
  });

  createRoot(root).render(
    <StrictMode>
      <TooltipProvider delay={400}>
        <RouterProvider router={router} />
        <Toaster richColors position="bottom-center" closeButton />
      </TooltipProvider>
    </StrictMode>,
  );

  // Background sync after paint when a session exists.
  queueMicrotask(() => {
    void syncNow().finally(() => {
      if (!isFirstSyncBlocking()) return;
      const status = getSyncStatus();
      if (status !== "pending") dismissFirstSyncGate();
    });
  });
}

void boot();
