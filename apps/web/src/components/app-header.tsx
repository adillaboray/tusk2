import { Link, useRouterState } from "@tanstack/react-router";
import { RiAddLine } from "@remixicon/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { StoredUser } from "../lib/auth-store";
import { isFirstSyncBlocking, subscribeFirstSyncGate } from "../lib/first-sync-gate";
import { requestNewTask } from "../lib/task-create";
import { AuthMenu } from "./auth-menu";
import { SyncChip } from "./sync-chip";

type AppHeaderProps = {
  user: StoredUser | null;
};

function navClass(active: boolean) {
  return [
    "inline-flex min-h-11 items-center rounded-md px-2.5 text-sm font-medium no-underline transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "bg-muted text-foreground"
      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
  ].join(" ");
}

/** Full-bleed chrome: brand + workspace nav | primary create + sync + account. */
export function AppHeader({ user }: AppHeaderProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const showWorkspaceChrome = pathname === "/" || pathname === "/organize";
  /** New task is Tasks-primary; hide on Organize so the screen job stays labels. */
  const showNewTask = pathname === "/";
  const tasksActive = pathname === "/";
  const organizeActive = pathname === "/organize";
  const [createBlocked, setCreateBlocked] = useState(isFirstSyncBlocking);

  useEffect(() => {
    return subscribeFirstSyncGate(() => {
      setCreateBlocked(isFirstSyncBlocking());
    });
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-card/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="flex w-full items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            to="/"
            aria-label="Tusk2 home"
            className="inline-flex min-h-11 shrink-0 items-center truncate rounded-md px-1 text-xl font-semibold text-foreground no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Tusk2
          </Link>
          {showWorkspaceChrome ? (
            <nav aria-label="Workspace" className="flex items-center gap-1">
              <Link to="/" aria-current={tasksActive ? "page" : undefined} className={navClass(tasksActive)}>
                Tasks
              </Link>
              <Link
                to="/organize"
                aria-current={organizeActive ? "page" : undefined}
                className={navClass(organizeActive)}
              >
                Organize
              </Link>
            </nav>
          ) : null}
        </div>

        <div className="flex min-w-0 items-center gap-2">
          {showNewTask ? (
            <>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="default"
                      size="icon"
                      className="size-11 sm:hidden"
                      aria-label="New task"
                      disabled={createBlocked}
                      onClick={() => requestNewTask()}
                    />
                  }
                >
                  <RiAddLine aria-hidden />
                </TooltipTrigger>
                <TooltipContent side="bottom">New task</TooltipContent>
              </Tooltip>
              <Button
                type="button"
                className="hidden min-h-11 sm:inline-flex"
                disabled={createBlocked}
                onClick={() => requestNewTask()}
              >
                <RiAddLine data-icon="inline-start" aria-hidden />
                New task
              </Button>
            </>
          ) : null}
          <nav aria-label="Account and sync" className="flex min-w-0 items-center gap-2">
            <SyncChip user={user} />
            <AuthMenu user={user} />
          </nav>
        </div>
      </div>
    </header>
  );
}
