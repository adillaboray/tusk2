import { APP_META } from "../lib/version-status";

/**
 * Shell chrome: ambient client version (not the Tasks datatable pagination footer).
 * Rich runtime (API health, topology, phase) stays in SyncChip dialog.
 */
export function AppFooter() {
  return (
    <footer
      className="border-t border-border/60 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
      aria-label="Application version"
    >
      <div className="mx-auto flex w-full max-w-6xl justify-center px-4 sm:justify-end sm:px-6 lg:px-8">
        <p className="font-mono text-xs text-muted-foreground">
          <span className="sr-only">
            {APP_META.name} version {APP_META.version}
          </span>
          <span aria-hidden>
            {APP_META.name} v{APP_META.version}
          </span>
        </p>
      </div>
    </footer>
  );
}
