/**
 * Lightweight AppRouter type surface for the web client.
 * Kept free of runtime Bun/sqlite imports so Vite can typecheck cleanly.
 */
export type AppRouter = {
  auth: {
    register: { mutate: (input: unknown) => Promise<AuthResult> };
    login: { mutate: (input: unknown) => Promise<AuthResult> };
    refresh: { mutate: (input: unknown) => Promise<AuthResult> };
    logout: { mutate: (input?: unknown) => Promise<{ ok: true }> };
    logoutAll: { mutate: (input?: unknown) => Promise<{ ok: true }> };
    listDevices: { query: () => Promise<Device[]> };
  };
  tasks: {
    list: { query: (input: unknown) => Promise<unknown> };
    listTags: { query: () => Promise<unknown> };
    listCategories: { query: () => Promise<unknown> };
  };
  sync: {
    pushPull: {
      mutate: (input: { messageBase64: string }) => Promise<{ messageBase64: string | null }>;
    };
  };
  blobs: {
    create: {
      mutate: (input: unknown) => Promise<{ hash: string; exists: boolean; uploadRequired: boolean }>;
    };
  };
};

type AuthResult = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: { id: string; email: string };
  deviceId: string;
};

type Device = {
  id: string;
  name: string;
  lastSeenAt: string;
  revokedAt: string | null;
};
