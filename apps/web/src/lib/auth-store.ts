import { del, get, set } from "idb-keyval";

const ACCESS_KEY = "tusk2.accessToken";
const REFRESH_KEY = "tusk2.refreshToken";
const USER_KEY = "tusk2.user";
const DEVICE_KEY = "tusk2.deviceId";

export type StoredUser = { id: string; email: string };

let memoryAccess: string | null = null;
type SessionListener = () => void;
const sessionListeners = new Set<SessionListener>();

function emitSession() {
  for (const listener of sessionListeners) listener();
}

export function subscribeSession(listener: SessionListener) {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export async function loadSession() {
  memoryAccess = (await get<string>(ACCESS_KEY)) ?? null;
  return {
    accessToken: memoryAccess,
    refreshToken: (await get<string>(REFRESH_KEY)) ?? null,
    user: (await get<StoredUser>(USER_KEY)) ?? null,
    deviceId: (await get<string>(DEVICE_KEY)) ?? null,
  };
}

export async function saveSession(input: {
  accessToken: string;
  refreshToken: string;
  user: StoredUser;
  deviceId: string;
}) {
  memoryAccess = input.accessToken;
  await Promise.all([
    set(ACCESS_KEY, input.accessToken),
    set(REFRESH_KEY, input.refreshToken),
    set(USER_KEY, input.user),
    set(DEVICE_KEY, input.deviceId),
  ]);
  emitSession();
}

export async function clearSession() {
  memoryAccess = null;
  await Promise.all([del(ACCESS_KEY), del(REFRESH_KEY), del(USER_KEY), del(DEVICE_KEY)]);
  emitSession();
}

export function getAccessToken() {
  return memoryAccess;
}

export async function getRefreshToken() {
  return (await get<string>(REFRESH_KEY)) ?? null;
}

export async function getDeviceId() {
  return (await get<string>(DEVICE_KEY)) ?? null;
}

export async function setAccessToken(token: string) {
  memoryAccess = token;
  await set(ACCESS_KEY, token);
}
