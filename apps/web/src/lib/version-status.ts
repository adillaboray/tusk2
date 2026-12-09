import {
  APP_AUTH_MODEL,
  APP_NAME,
  APP_PHASE,
  APP_SYNC_TRANSPORT,
  APP_TOPOLOGY,
  APP_VERSION,
} from "@tusk2/shared";
import { getApiUrl } from "./api";
import type { SyncStatus } from "./crdt-store";

export type ApiHealthStatus = "ok" | "down" | "checking";

export type ApiHealth = {
  status: ApiHealthStatus;
  version?: string;
  topology?: string;
  checkedAt?: number;
  error?: string;
};

export type VersionStatusSnapshot = {
  app: {
    name: string;
    version: string;
    topology: typeof APP_TOPOLOGY;
    auth: typeof APP_AUTH_MODEL;
    syncTransport: typeof APP_SYNC_TRANSPORT;
    phase: typeof APP_PHASE;
    mode: "development" | "production";
  };
  client: {
    online: boolean;
    sync: SyncStatus;
    signedIn: boolean;
  };
  api: ApiHealth;
};

export const APP_META = {
  name: APP_NAME,
  version: APP_VERSION,
  topology: APP_TOPOLOGY,
  auth: APP_AUTH_MODEL,
  syncTransport: APP_SYNC_TRANSPORT,
  phase: APP_PHASE,
} as const;

export function getAppMode(): "development" | "production" {
  return import.meta.env.DEV ? "development" : "production";
}

export async function fetchApiHealth(signal?: AbortSignal): Promise<ApiHealth> {
  const checkedAt = Date.now();
  try {
    const res = await fetch(`${getApiUrl()}/health`, {
      method: "GET",
      signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { status: "down", checkedAt, error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      ok?: boolean;
      version?: string;
      topology?: string;
    };
    if (!json.ok) {
      return { status: "down", checkedAt, error: "unhealthy" };
    }
    return {
      status: "ok",
      version: json.version,
      topology: json.topology,
      checkedAt,
    };
  } catch (err) {
    return {
      status: "down",
      checkedAt,
      error: err instanceof Error ? err.message : "unreachable",
    };
  }
}

export function syncLabel(sync: SyncStatus): string {
  switch (sync) {
    case "synced":
      return "Synced";
    case "pending":
      return "Pending";
    case "offline":
      return "Offline";
    case "error":
      return "Error";
  }
}
