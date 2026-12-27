const DEFAULT_TIMEOUT_MS = 8000;

let blocking = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function isFirstSyncBlocking() {
  return blocking;
}

export function subscribeFirstSyncGate(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissFirstSyncGate() {
  if (!blocking && timer == null) return;
  blocking = false;
  if (timer != null) {
    clearTimeout(timer);
    timer = null;
  }
  emit();
}

export function startFirstSyncGate(timeoutMs = DEFAULT_TIMEOUT_MS) {
  blocking = true;
  if (timer != null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    dismissFirstSyncGate();
  }, timeoutMs);
  emit();
}
