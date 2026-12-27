import { RiRefreshLine } from "@remixicon/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { StoredUser } from "../lib/auth-store";
import {
  getSyncStatus,
  subscribeStore,
  syncNow,
  type SyncStatus,
} from "../lib/crdt-store";
import {
  APP_META,
  fetchApiHealth,
  getAppMode,
  syncLabel,
  type ApiHealth,
} from "../lib/version-status";

type SyncChipProps = {
  user: StoredUser | null;
};

function statusTone(sync: SyncStatus): "secondary" | "destructive" | "outline" {
  if (sync === "error") return "destructive";
  if (sync === "synced") return "outline";
  return "secondary";
}

function StatusRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-foreground">{children}</dd>
    </div>
  );
}

export function SyncChip({ user }: SyncChipProps) {
  const [sync, setSync] = useState<SyncStatus>(getSyncStatus());
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [api, setApi] = useState<ApiHealth>({ status: "checking" });
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [announce, setAnnounce] = useState(`Sync ${syncLabel(getSyncStatus())}`);
  const prevSync = useRef<SyncStatus>(getSyncStatus());

  useEffect(() => {
    return subscribeStore(() => {
      const next = getSyncStatus();
      setSync(next);
      if (next !== prevSync.current && (next === "synced" || next === "error")) {
        setAnnounce(`Sync ${syncLabel(next)}`);
      }
      prevSync.current = next;
    });
  }, []);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const ac = new AbortController();
    setApi({ status: "checking" });
    void fetchApiHealth(ac.signal).then(setApi);
    return () => ac.abort();
  }, [open]);

  async function onSyncNow() {
    setSyncing(true);
    try {
      await syncNow({ quiet: false });
      setApi(await fetchApiHealth());
    } finally {
      setSyncing(false);
    }
  }

  const label = syncLabel(sync);
  const tone = statusTone(sync);

  return (
    <>
      <span role="status" aria-atomic="true" className="sr-only">
        {announce}
      </span>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 text-muted-foreground"
              aria-label={`Sync ${label}. Open status details.`}
              onClick={() => setOpen(true)}
            />
          }
        >
          <span className="relative inline-flex items-center justify-center">
            <RiRefreshLine aria-hidden className={syncing ? "animate-spin" : undefined} />
            <span
              aria-hidden
              className={
                sync === "synced"
                  ? "absolute -top-0.5 -right-0.5 size-2 rounded-full bg-foreground/70"
                  : sync === "error"
                    ? "absolute -top-0.5 -right-0.5 size-2 rounded-full bg-destructive"
                    : "absolute -top-0.5 -right-0.5 size-2 rounded-full bg-muted-foreground"
              }
            />
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom">Sync: {label}</TooltipContent>
      </Tooltip>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>Status</DialogTitle>
            <DialogDescription>
              {APP_META.name} runtime · topology {APP_META.topology}
            </DialogDescription>
          </DialogHeader>

          <dl className="flex flex-col text-sm">
            <StatusRow label="CRDT sync">
              <Badge variant={tone}>{label}</Badge>
            </StatusRow>
            <Separator />
            <StatusRow label="Network">
              <Badge variant={online ? "outline" : "destructive"}>
                {online ? "online" : "offline"}
              </Badge>
            </StatusRow>
            <Separator />
            <StatusRow label="Session">
              <Badge variant={user ? "secondary" : "outline"}>
                {user ? "signed in" : "local only"}
              </Badge>
            </StatusRow>
            <Separator />
            <StatusRow label="API">
              {api.status === "checking" ? (
                <Badge variant="secondary">checking…</Badge>
              ) : api.status === "ok" ? (
                <span className="inline-flex flex-col items-end gap-1">
                  <Badge variant="outline">reachable</Badge>
                  <span className="font-mono text-xs text-muted-foreground">
                    {api.version ?? "?"}
                    {api.topology ? ` · topo ${api.topology}` : ""}
                  </span>
                </span>
              ) : (
                <span className="inline-flex flex-col items-end gap-1">
                  <Badge variant="destructive">unreachable</Badge>
                  {api.error ? (
                    <span className="text-xs font-normal text-muted-foreground">{api.error}</span>
                  ) : null}
                </span>
              )}
            </StatusRow>
            <Separator />
            <StatusRow label="Build">
              <span className="font-mono text-xs">
                v{APP_META.version} · {getAppMode()} · {APP_META.phase}
              </span>
            </StatusRow>
            <Separator />
            <StatusRow label="Transport">
              <span className="font-mono text-xs">{APP_META.syncTransport}</span>
            </StatusRow>
          </dl>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={syncing}
              onClick={() => {
                setApi({ status: "checking" });
                void fetchApiHealth().then(setApi);
              }}
            >
              Recheck API
            </Button>
            <Button type="button" disabled={syncing || !user} onClick={() => void onSyncNow()}>
              {syncing ? "Syncing…" : "Sync now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
