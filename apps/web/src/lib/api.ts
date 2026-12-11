import { createTRPCProxyClient, httpBatchLink } from "@trpc/client";
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  loadSession,
  saveSession,
  setAccessToken,
} from "./auth-store";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

export function getApiUrl() {
  return API_URL;
}

type AuthResult = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: { id: string; email: string };
  deviceId: string;
};

function unwrapTrpcData<T>(json: unknown): T | null {
  if (!json || typeof json !== "object") return null;
  const root = json as { result?: { data?: T | { json?: T } }; error?: unknown };
  if (root.error) return null;
  const data = root.result?.data;
  if (data && typeof data === "object" && "json" in data) {
    return ((data as { json?: T }).json ?? null) as T | null;
  }
  return (data ?? null) as T | null;
}

/** Refresh access token using the non-batch tRPC mutation shape the API expects. */
export async function refreshIfNeeded(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${API_URL}/trpc/auth.refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        await clearSession();
      }
      return null;
    }
    const json = await res.json();
    const data = unwrapTrpcData<AuthResult>(json);
    if (!data?.accessToken || !data.refreshToken || !data.user || !data.deviceId) {
      return null;
    }
    await saveSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
      deviceId: data.deviceId,
    });
    return data.accessToken;
  } catch {
    return null;
  }
}

/** Ensure memory session is loaded and access token is usable (refresh if needed). */
export async function ensureAccessToken(): Promise<string | null> {
  await loadSession();
  let token = getAccessToken();
  if (!token) {
    token = await refreshIfNeeded();
    return token;
  }
  // Proactively refresh when JWT is missing/expired (avoid first-sync 401).
  try {
    const payload = JSON.parse(atob(token.split(".")[1] ?? "")) as { exp?: number };
    const expMs = (payload.exp ?? 0) * 1000;
    if (expMs && Date.now() >= expMs - 15_000) {
      token = (await refreshIfNeeded()) ?? token;
    }
  } catch {
    // Non-JWT or malformed — try refresh once.
    token = (await refreshIfNeeded()) ?? token;
  }
  return getAccessToken();
}

/** Untyped proxy — server AppRouter is the source of truth at runtime. */
export const trpc = createTRPCProxyClient({
  links: [
    httpBatchLink({
      url: `${API_URL}/trpc`,
      async headers() {
        const token = getAccessToken();
        return token ? { Authorization: `Bearer ${token}` } : {};
      },
      fetch(url, options) {
        return fetch(url, options).then(async (res) => {
          if (res.status !== 401) return res;
          const next = await refreshIfNeeded();
          if (!next) return res;
          await setAccessToken(next);
          const headers = new Headers(options?.headers);
          headers.set("Authorization", `Bearer ${next}`);
          return fetch(url, { ...options, headers });
        });
      },
    }),
  ],
}) as any;

export async function uploadBlob(hash: string, file: File) {
  const token = await ensureAccessToken();
  if (!token) throw new Error("Not authenticated");
  const res = await fetch(`${API_URL}/blobs/${hash}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": file.type,
      // ASCII-safe for CORS/header parsers; API falls back to "image" if missing
      "x-file-name": encodeURIComponent(file.name.slice(0, 200) || "image"),
    },
    body: file,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Upload failed: ${res.status}${detail ? ` ${detail}` : ""}`);
  }
}
