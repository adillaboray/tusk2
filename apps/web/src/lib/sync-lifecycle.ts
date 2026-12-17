export type SyncLifecycleTarget = {
  visibilityState: string;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
};

export type SyncClock = {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
};

export type SyncLifecycleHooks = {
  /** Quiet pull when the document is shown again. */
  pull: () => void;
  /** Push unsynced local edits before the page is frozen. */
  flush: () => void;
};

/**
 * Sync-on-focus plus a flush when the page is hidden.
 * A document that stays visible is not pulled; that is Phase C.
 */
export function bindSyncLifecycle(
  doc: SyncLifecycleTarget,
  win: {
    addEventListener(type: string, listener: () => void): void;
    removeEventListener(type: string, listener: () => void): void;
  },
  clock: SyncClock,
  hooks: SyncLifecycleHooks,
  focusDelayMs = 300,
): () => void {
  let timer: unknown = null;
  const clearTimer = () => {
    if (timer == null) return;
    clock.clearTimeout(timer);
    timer = null;
  };
  const schedulePull = () => {
    clearTimer();
    timer = clock.setTimeout(() => {
      timer = null;
      hooks.pull();
    }, focusDelayMs);
  };
  const flushNow = () => {
    clearTimer();
    hooks.flush();
  };
  const onVisibility = () => {
    if (doc.visibilityState === "visible") schedulePull();
    else flushNow();
  };
  const onPageShow = () => schedulePull();
  const onPageHide = () => flushNow();

  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("pageshow", onPageShow);
  win.addEventListener("pagehide", onPageHide);

  return () => {
    clearTimer();
    doc.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("pageshow", onPageShow);
    win.removeEventListener("pagehide", onPageHide);
  };
}
