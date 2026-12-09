export const TASK_STATUSES = ["todo", "doing", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Keep in sync with apps/web and apps/api package.json version fields. */
export const APP_VERSION = "0.1.0";
export const APP_NAME = "Tusk2";
/** Locked MVP topology: solo user, multi-device CRDT. */
export const APP_TOPOLOGY = "B" as const;
export const APP_AUTH_MODEL = "single-user" as const;
export const APP_SYNC_TRANSPORT = "http-push-pull" as const;
export const APP_PHASE = "mvp" as const;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_TASK = 10;
