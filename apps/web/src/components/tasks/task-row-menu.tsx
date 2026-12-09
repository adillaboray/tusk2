import { RiDeleteBinLine, RiEditLine, RiMore2Line } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TaskProjection } from "@tusk2/shared";

type TaskRowMenuProps = {
  task: TaskProjection;
  onEdit: (task: TaskProjection) => void;
  onRequestDelete: (task: TaskProjection) => void;
};

/** Compact row overflow menu (shell DropdownMenu — keep out of @tusk2/ui tree). */
export function TaskRowMenu({ task, onEdit, onRequestDelete }: TaskRowMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-8"
            aria-label={`Actions for ${task.title}`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          />
        }
      >
        <RiMore2Line aria-hidden className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuGroup>
          <DropdownMenuItem
            onClick={() => {
              onEdit(task);
            }}
          >
            <RiEditLine />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              onRequestDelete(task);
            }}
          >
            <RiDeleteBinLine />
            Delete
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
