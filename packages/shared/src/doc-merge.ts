import * as Automerge from "@automerge/automerge";
import { chooseDocSide, type DocChoice, type DocTie } from "./doc-choice";

type Taskish = { deleted?: boolean };

export function isVirginDoc(doc: Automerge.Doc<unknown>): boolean {
  return Automerge.getAllChanges(doc).length <= 1;
}

export function liveTaskCount(doc: Automerge.Doc<{ tasks?: Record<string, Taskish | undefined> }>): number {
  return Object.values(doc.tasks ?? {}).filter((task) => task && !task.deleted).length;
}

/** True when the documents share at least one change hash (same Automerge root). */
export function sharesHistory(left: Automerge.Doc<unknown>, right: Automerge.Doc<unknown>): boolean {
  const hashes = new Set(Automerge.getAllChanges(left).map((change) => Automerge.decodeChange(change).hash));
  if (hashes.size === 0) return false;
  return Automerge.getAllChanges(right).some((change) => hashes.has(Automerge.decodeChange(change).hash));
}

export function resolveDoc<T>(
  local: Automerge.Doc<T>,
  remote: Automerge.Doc<T>,
  tie: DocTie,
): { doc: Automerge.Doc<T>; choice: DocChoice; sharedHistory: boolean } {
  const sharedHistory = sharesHistory(local, remote);
  const choice = chooseDocSide({
    localVirgin: isVirginDoc(local),
    remoteVirgin: isVirginDoc(remote),
    localLive: liveTaskCount(local as Automerge.Doc<{ tasks?: Record<string, Taskish | undefined> }>),
    remoteLive: liveTaskCount(remote as Automerge.Doc<{ tasks?: Record<string, Taskish | undefined> }>),
    sharedHistory,
    tie,
  });
  if (choice === "local") return { doc: local, choice, sharedHistory };
  if (choice === "remote") return { doc: remote, choice, sharedHistory };
  return { doc: Automerge.merge(local, remote), choice, sharedHistory };
}
