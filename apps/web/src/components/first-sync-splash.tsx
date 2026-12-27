import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { isFirstSyncBlocking, subscribeFirstSyncGate } from "../lib/first-sync-gate";

/** Blocks create/edit only while a virgin signed-in device adopts the server doc. */
export function FirstSyncSplash() {
  const [blocking, setBlocking] = useState(isFirstSyncBlocking);

  useEffect(() => {
    return subscribeFirstSyncGate(() => {
      setBlocking(isFirstSyncBlocking());
    });
  }, []);

  if (!blocking) return null;

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col gap-4 bg-background px-4 py-5 sm:px-6 sm:py-8"
      aria-busy="true"
      aria-live="polite"
      role="status"
    >
      <p className="text-sm text-muted-foreground">Loading your tasks…</p>
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full rounded-md" />
        ))}
      </div>
    </div>
  );
}
