import { cn } from "@/lib/utils";

type TaskProgressProps = {
  value: number | null | undefined;
  className?: string;
  /** Wider layout for mobile cards. */
  size?: "sm" | "md";
};

function clampProgress(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Compact progress: thin track + percentage (a11y via progressbar). */
export function TaskProgress({ value, className, size = "sm" }: TaskProgressProps) {
  const pct = clampProgress(value);

  return (
    <div
      className={cn(
        "flex items-center gap-2",
        size === "sm" ? "min-w-[6.5rem]" : "w-full max-w-xs",
        className,
      )}
    >
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={`${pct}% complete`}
        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none",
            pct >= 100 ? "bg-emerald-600/80 dark:bg-emerald-400/80" : "bg-foreground/70",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
        {pct}%
      </span>
    </div>
  );
}
