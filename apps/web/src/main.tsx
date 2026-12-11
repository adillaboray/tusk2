import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster, toast } from "@tusk2/ui";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ensureAccessToken, trpc } from "./lib/api";
import { flushPendingBlobUploads } from "./lib/blobs";
import { initCrdtStore, syncNow } from "./lib/crdt-store";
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

  try {
    await ensureAccessToken();
    await initCrdtStore();
  } catch (err) {
    console.error(err);
    // Still mount UI; toast after render.
    queueMicrotask(() => {
      toast.error(err instanceof Error ? err.message : "Failed to init local store");
    });
  }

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
    void syncNow();
  });
}

void boot();
