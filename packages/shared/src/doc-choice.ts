/**
 * Which Automerge document survives a sync.
 *
 * `local` is the copy already stored (the hub, or the device about to import).
 * `remote` is the incoming copy (a client push, or the hub reply).
 *
 * Shared change history always merges, including when a delete lowers the
 * live-task count. Independent roots must not be merged: that drops tasks.
 * On a count tie the caller picks the canonical side (`tie`).
 */
export type DocTie = "local" | "remote";
export type DocChoice = "local" | "remote" | "merge";

export function chooseDocSide(input: {
  localVirgin: boolean;
  remoteVirgin: boolean;
  localLive: number;
  remoteLive: number;
  sharedHistory: boolean;
  tie: DocTie;
}): DocChoice {
  if (input.remoteVirgin && !input.localVirgin) return "local";
  if (input.localVirgin && !input.remoteVirgin) return "remote";
  if (input.localVirgin && input.remoteVirgin) return "local";
  if (!input.sharedHistory) {
    if (input.remoteLive > input.localLive) return "remote";
    if (input.localLive > input.remoteLive) return "local";
    return input.tie;
  }
  return "merge";
}
