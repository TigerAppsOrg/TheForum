"use client";

import { FileText, LogOut, Plus, Settings, Shield } from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { NotificationDropdown } from "~/components/layout/notification-dropdown";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { cn } from "~/lib/utils";

/**
 * Top utility bar: the wordmark (phones only — the floating sidebar carries
 * navigation on larger screens), New event, notifications and the account
 * menu, which is where Log out lives on every screen size.
 *
 * The `floating` variant (full-bleed routes like the map) overlays the page
 * instead of taking a row: just the notification and account buttons, hovering
 * top-right. The strip itself ignores pointer events so the canvas beneath it
 * stays draggable.
 */
export function AppHeader({ variant = "default" }: { variant?: "default" | "floating" }) {
  const { data: session } = useSession();
  const name = session?.user?.name ?? session?.user?.netId ?? "";
  const netId = session?.user?.netId;
  const initial = name[0]?.toUpperCase() ?? "?";
  const floating = variant === "floating";

  return (
    <header
      className={cn(
        "z-30 flex shrink-0 items-center gap-4",
        floating
          ? "pointer-events-none absolute inset-x-0 top-0 px-3 pt-3 md:px-14 md:pt-[38px]"
          : "h-14 px-4 sm:px-6",
      )}
    >
      {!floating && (
        <Link
          href="/explore"
          className="shrink-0 rounded font-serif text-[22px] italic md:hidden leading-none tracking-tight text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean"
        >
          The Forum
        </Link>
      )}

      <div
        className={cn(
          "ml-auto flex items-center",
          floating ? "pointer-events-auto gap-3" : "gap-1.5",
        )}
      >
        {!floating && (
          <Link
            href="/events/create"
            className="hidden items-center gap-1 rounded-md px-2.5 py-1.5 font-dm-sans text-[13px] font-medium text-forum-cerulean transition-colors hover:bg-forum-turquoise/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean sm:flex"
          >
            <Plus size={14} aria-hidden />
            New event
          </Link>
        )}
        {floating ? (
          // Over busy map tiles the bare bell needs a backdrop to stay legible.
          <span className="rounded-full bg-white/90 shadow-sm backdrop-blur-sm">
            <NotificationDropdown />
          </span>
        ) : (
          <NotificationDropdown />
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account menu"
              className={cn(
                "flex items-center justify-center rounded-full bg-forum-cerulean font-dm-sans font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean focus-visible:ring-offset-2",
                floating ? "size-11 text-[16px] shadow-sm" : "size-9 text-[14px]",
              )}
            >
              <span aria-hidden>{initial}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 font-dm-sans">
            {name && (
              <>
                <DropdownMenuLabel className="flex flex-col">
                  <span className="truncate text-[13px] font-bold text-black">{name}</span>
                  {netId && netId !== name && (
                    <span className="truncate text-[11px] font-normal text-forum-light-gray">
                      @{netId}
                    </span>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <Settings aria-hidden />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/privacy">
                <Shield aria-hidden />
                Privacy
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/terms">
                <FileText aria-hidden />
                Terms of Use
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => signOut({ redirectTo: "/api/auth/cas/logout" })}>
              <LogOut aria-hidden />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
