import { Link, useNavigate } from "@tanstack/react-router";
import {
  RiLogoutBoxRLine,
  RiShieldUserLine,
  RiUserLine,
} from "@remixicon/react";
import { toast } from "@tusk2/ui";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { trpc } from "../lib/api";
import { clearSession, type StoredUser } from "../lib/auth-store";

function emailInitials(email: string): string {
  const local = email.split("@")[0]?.trim() || "?";
  const parts = local.split(/[._\-+]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

type AuthMenuProps = {
  user: StoredUser | null;
};

export function AuthMenu({ user }: AuthMenuProps) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              to="/auth"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground no-underline hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Sign in"
            />
          }
        >
          <Avatar size="default" className="size-9">
            <AvatarFallback className="bg-muted text-muted-foreground">
              <RiUserLine aria-hidden />
            </AvatarFallback>
          </Avatar>
        </TooltipTrigger>
        <TooltipContent side="bottom">Sign in</TooltipContent>
      </Tooltip>
    );
  }

  async function onLogout() {
    setBusy(true);
    try {
      try {
        await trpc.auth.logout.mutate({});
      } catch {
        // Clear local session even if network fails.
      }
      await clearSession();
      toast.success("Signed out");
      await navigate({ to: "/auth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Logout failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-full"
            aria-label={`Account menu for ${user.email}`}
            title={user.email}
            disabled={busy}
          />
        }
      >
        <Avatar size="default" className="size-9">
          <AvatarFallback className="bg-secondary font-medium text-secondary-foreground">
            {emailInitials(user.email)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-56 w-auto">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate font-normal text-foreground">
            {user.email}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            onClick={() => {
              void navigate({ to: "/auth" });
            }}
          >
            <RiShieldUserLine />
            Account & devices
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            disabled={busy}
            onClick={() => {
              void onLogout();
            }}
          >
            <RiLogoutBoxRLine />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
