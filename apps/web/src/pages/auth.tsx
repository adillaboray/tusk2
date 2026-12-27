import { useNavigate } from "@tanstack/react-router";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
} from "@tusk2/ui";
import { useCallback, useEffect, useState } from "react";
import { trpc } from "../lib/api";
import { clearSession, loadSession, saveSession, type StoredUser } from "../lib/auth-store";
import { getSyncStatus, syncNow } from "../lib/crdt-store";
import { maybeStartFirstSyncGate } from "../lib/first-sync";
import { dismissFirstSyncGate, isFirstSyncBlocking } from "../lib/first-sync-gate";

type DeviceRow = {
  id: string;
  name: string;
  lastSeenAt: string;
  revokedAt: string | null;
};

export function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);

  const refreshSessionUi = useCallback(async () => {
    const session = await loadSession();
    setUser(session.user);
    setDeviceId(session.deviceId);
    if (!session.user) {
      setDevices([]);
      return;
    }
    setLoadingDevices(true);
    try {
      const list = (await trpc.auth.listDevices.query()) as DeviceRow[];
      setDevices(list);
    } catch (err) {
      console.warn("listDevices failed", err);
      setDevices([]);
    } finally {
      setLoadingDevices(false);
    }
  }, []);

  useEffect(() => {
    void refreshSessionUi();
  }, [refreshSessionUi]);

  async function handleAuth(mode: "login" | "register") {
    setBusy(true);
    try {
      const deviceName = navigator.userAgent.slice(0, 80);
      const result =
        mode === "login"
          ? await trpc.auth.login.mutate({ email, password, deviceName })
          : await trpc.auth.register.mutate({ email, password, deviceName });
      await saveSession(result);
      toast.success(mode === "login" ? "Signed in" : "Account created");
      await maybeStartFirstSyncGate();
      await syncNow();
      if (isFirstSyncBlocking() && getSyncStatus() !== "pending") {
        dismissFirstSyncGate();
      }
      await navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Auth failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      try {
        await trpc.auth.logout.mutate({});
      } catch {
        // Still clear local session if network/auth fails
      }
      await clearSession();
      setUser(null);
      setDevices([]);
      toast.success("Signed out");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Logout failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogoutAll() {
    setBusy(true);
    try {
      await trpc.auth.logoutAll.mutate({});
      await clearSession();
      setUser(null);
      setDevices([]);
      toast.success("Signed out on all devices");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Logout all failed");
    } finally {
      setBusy(false);
    }
  }

  if (user) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 py-2 sm:py-8">
        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-2xl sm:text-3xl">Account</CardTitle>
            <CardDescription>Signed in as {user.email}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button className="w-full" variant="outline" disabled={busy} onClick={() => void handleLogout()}>
                Sign out this device
              </Button>
              <Button
                className="w-full"
                variant="destructive"
                disabled={busy}
                onClick={() => void handleLogoutAll()}
              >
                Sign out all devices
              </Button>
            </div>
            <Button className="w-full" variant="ghost" onClick={() => void navigate({ to: "/" })}>
              Back to tasks
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-xl">Devices</CardTitle>
            <CardDescription>Sessions bound to this account.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {loadingDevices ? (
              <p className="text-sm text-muted-foreground">Loading devices…</p>
            ) : devices.length === 0 ? (
              <p className="text-sm text-muted-foreground">No devices returned.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {devices.map((d) => {
                  const isCurrent = d.id === deviceId;
                  const revoked = !!d.revokedAt;
                  return (
                    <li
                      key={d.id}
                      className="flex flex-col gap-1 border border-border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{d.name || "Device"}</div>
                        <div className="text-xs text-muted-foreground">
                          Last seen {new Date(d.lastSeenAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {isCurrent ? <Badge variant="success">This device</Badge> : null}
                        {revoked ? (
                          <Badge variant="destructive">Revoked</Badge>
                        ) : (
                          <Badge variant="outline">Active</Badge>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <Button
              variant="secondary"
              disabled={loadingDevices}
              onClick={() => void refreshSessionUi()}
            >
              Refresh device list
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center py-2 sm:py-8">
      <Card>
        <CardHeader className="gap-2">
          <CardTitle className="text-2xl sm:text-3xl">Welcome to Tusk2</CardTitle>
          <CardDescription>Single-user account for multi-device sync.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Tabs defaultValue="login">
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1">
              <TabsTrigger value="login" className="min-h-11">
                Sign in
              </TabsTrigger>
              <TabsTrigger value="register" className="min-h-11">
                Register
              </TabsTrigger>
            </TabsList>
            <TabsContent value="login" className="flex flex-col gap-3 pt-3">
              <AuthFields
                email={email}
                password={password}
                setEmail={setEmail}
                setPassword={setPassword}
              />
              <Button className="w-full" disabled={busy} onClick={() => void handleAuth("login")}>
                {busy ? "Signing in…" : "Sign in"}
              </Button>
            </TabsContent>
            <TabsContent value="register" className="flex flex-col gap-3 pt-3">
              <AuthFields
                email={email}
                password={password}
                setEmail={setEmail}
                setPassword={setPassword}
              />
              <p className="text-xs text-muted-foreground">Password must be at least 12 characters.</p>
              <Button className="w-full" disabled={busy} onClick={() => void handleAuth("register")}>
                {busy ? "Creating…" : "Create account"}
              </Button>
            </TabsContent>
          </Tabs>
          <Button
            className="w-full"
            variant="ghost"
            onClick={async () => {
              await clearSession();
              toast.success("Local session cleared");
            }}
          >
            Clear local session
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function AuthFields({
  email,
  password,
  setEmail,
  setPassword,
}: {
  email: string;
  password: string;
  setEmail: (v: string) => void;
  setPassword: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
    </div>
  );
}
