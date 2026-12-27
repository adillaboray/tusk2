type FreshnessListener = (changedIds: string[]) => void;

const listeners = new Set<FreshnessListener>();
let toastHandler: ((message: string) => void) | null = null;

export function setFreshnessToastHandler(handler: ((message: string) => void) | null) {
  toastHandler = handler;
}

export function subscribeFreshness(listener: FreshnessListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** List already shows the new rows; toast is extra, never the only signal. */
export function notifyRemoteListChange(changedIds: string[]) {
  if (changedIds.length === 0) return;
  toastHandler?.("Task updated");
  for (const listener of listeners) listener(changedIds);
}
