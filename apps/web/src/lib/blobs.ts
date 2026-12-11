import {
  ALLOWED_IMAGE_MIMES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_TASK,
  type AllowedImageMime,
  type AttachmentMeta,
} from "@tusk2/shared";
import { del, get, set } from "idb-keyval";
import { ensureAccessToken, getApiUrl, uploadBlob } from "./api";

const PENDING_BLOBS_KEY = "tusk2.local.pendingBlobs";

type PendingBlob = {
  hash: string;
  name: string;
  mime: AllowedImageMime;
  size: number;
  /** base64 of file bytes for offline retry */
  dataBase64: string;
};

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

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function validateImageFile(file: File): string | null {
  if (!(ALLOWED_IMAGE_MIMES as readonly string[]).includes(file.type)) {
    return "Only JPEG, PNG, or WebP images are allowed";
  }
  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return "Image must be between 1 byte and 5MB";
  }
  return null;
}

export async function prepareAttachment(
  file: File,
  existingCount: number,
): Promise<{ meta: AttachmentMeta; objectUrl: string; uploaded: boolean }> {
  if (existingCount >= MAX_ATTACHMENTS_PER_TASK) {
    throw new Error(`At most ${MAX_ATTACHMENTS_PER_TASK} images per task`);
  }
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const buffer = await file.arrayBuffer();
  const hash = await sha256Hex(buffer);
  const mime = file.type as AllowedImageMime;
  const meta: AttachmentMeta = {
    hash,
    name: file.name.slice(0, 255) || "image",
    mime,
    size: file.size,
  };

  const pending = ((await get<Record<string, PendingBlob>>(PENDING_BLOBS_KEY)) ?? {}) as Record<
    string,
    PendingBlob
  >;
  pending[hash] = {
    hash,
    name: meta.name,
    mime,
    size: meta.size,
    dataBase64: bytesToBase64(new Uint8Array(buffer)),
  };
  await set(PENDING_BLOBS_KEY, pending);

  // Best-effort immediate upload when online + signed in.
  // Bytes stay in the pending queue until the server confirms (INSERT into blobs + file).
  let uploaded = false;
  if (navigator.onLine) {
    try {
      await uploadBlob(hash, file);
      delete pending[hash];
      await set(PENDING_BLOBS_KEY, pending);
      uploaded = true;
    } catch (err) {
      // Keep pending for flushPendingBlobUploads on syncNow
      console.warn("blob upload deferred to sync", hash, err);
    }
  }

  return { meta, objectUrl: URL.createObjectURL(file), uploaded };
}

export async function flushPendingBlobUploads(): Promise<number> {
  const token = await ensureAccessToken();
  if (!token || !navigator.onLine) return 0;

  const pending = ((await get<Record<string, PendingBlob>>(PENDING_BLOBS_KEY)) ?? {}) as Record<
    string,
    PendingBlob
  >;
  let uploaded = 0;
  for (const blob of Object.values(pending)) {
    try {
      const bytes = base64ToBytes(blob.dataBase64);
      // Pass Uint8Array directly — using .buffer can include unrelated bytes and break hash checks.
      const file = new File([bytes], blob.name, { type: blob.mime });
      await uploadBlob(blob.hash, file);
      delete pending[blob.hash];
      uploaded += 1;
    } catch (err) {
      console.warn("pending blob upload failed", blob.hash, err);
    }
  }
  await set(PENDING_BLOBS_KEY, pending);
  return uploaded;
}

export async function removePendingBlob(hash: string) {
  const pending = ((await get<Record<string, PendingBlob>>(PENDING_BLOBS_KEY)) ?? {}) as Record<
    string,
    PendingBlob
  >;
  if (pending[hash]) {
    delete pending[hash];
    await set(PENDING_BLOBS_KEY, pending);
  }
}

/** Auth-aware blob fetch → object URL (caller should revoke). */
export async function fetchBlobObjectUrl(hash: string): Promise<string | null> {
  const token = await ensureAccessToken();
  if (!token) {
    // Try pending local bytes
    const pending = ((await get<Record<string, PendingBlob>>(PENDING_BLOBS_KEY)) ?? {}) as Record<
      string,
      PendingBlob
    >;
    const local = pending[hash];
    if (!local) return null;
    const bytes = base64ToBytes(local.dataBase64);
    return URL.createObjectURL(new Blob([bytes], { type: local.mime }));
  }

  const res = await fetch(`${getApiUrl()}/blobs/${hash}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const pending = ((await get<Record<string, PendingBlob>>(PENDING_BLOBS_KEY)) ?? {}) as Record<
      string,
      PendingBlob
    >;
    const local = pending[hash];
    if (!local) return null;
    const bytes = base64ToBytes(local.dataBase64);
    return URL.createObjectURL(new Blob([bytes], { type: local.mime }));
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function clearAllPendingBlobs() {
  await del(PENDING_BLOBS_KEY);
}
