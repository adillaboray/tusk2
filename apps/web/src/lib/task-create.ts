import { isFirstSyncBlocking } from "./first-sync-gate";

type Listener = () => void;

const listeners = new Set<Listener>();

/** Header (and other chrome) request opening the create-task dialog. */
export function requestNewTask() {
  if (isFirstSyncBlocking()) return;
  for (const listener of listeners) listener();
}

export function subscribeNewTaskRequest(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
