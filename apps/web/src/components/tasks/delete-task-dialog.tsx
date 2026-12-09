import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@tusk2/ui";
import type { TaskProjection } from "@tusk2/shared";

type DeleteTaskDialogProps = {
  task: TaskProjection | null;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function DeleteTaskDialog({
  task,
  busy,
  onOpenChange,
  onConfirm,
}: DeleteTaskDialogProps) {
  return (
    <Dialog open={!!task} onOpenChange={(open) => !busy && onOpenChange(open)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="pr-10">
          <DialogTitle>Delete task?</DialogTitle>
          <DialogDescription>
            {task ? (
              <>
                This will remove <span className="font-medium text-foreground">{task.title}</span> from
                this device. Synced devices will pick up the delete on the next sync.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Keep task
          </Button>
          <Button type="button" variant="destructive" disabled={busy} onClick={onConfirm}>
            {busy ? "Deleting…" : "Delete task"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
