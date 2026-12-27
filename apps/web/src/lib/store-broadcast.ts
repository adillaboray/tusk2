const CHANNEL_NAME = "tusk2";

export type StoreChangedMessage = { type: "store-changed" };

type PeerHandler = () => void | Promise<void>;

let channel: BroadcastChannel | null = null;
let applyingPeer = false;
let peerChain: Promise<void> = Promise.resolve();

export function isApplyingPeerStoreChange() {
  return applyingPeer;
}

/** Tell other same-origin tabs that IndexedDB Automerge bytes changed. */
export function publishStoreChanged() {
  if (applyingPeer) return;
  if (typeof BroadcastChannel === "undefined") return;
  const next = channel ?? new BroadcastChannel(CHANNEL_NAME);
  channel = next;
  const message: StoreChangedMessage = { type: "store-changed" };
  next.postMessage(message);
}

/**
 * Listen for peer writes. The sender does not receive its own message.
 * Overlapping messages are serialized so two rehydrates cannot race.
 */
export function bindStoreBroadcast(onPeerChange: PeerHandler): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  if (channel) channel.close();
  channel = new BroadcastChannel(CHANNEL_NAME);
  peerChain = Promise.resolve();
  channel.onmessage = (event: MessageEvent<StoreChangedMessage>) => {
    if (event.data?.type !== "store-changed") return;
    peerChain = peerChain
      .then(async () => {
        applyingPeer = true;
        try {
          await onPeerChange();
        } finally {
          applyingPeer = false;
        }
      })
      .catch((err) => {
        console.warn("peer store rehydrate failed", err);
      });
  };
  return () => {
    channel?.close();
    channel = null;
  };
}
