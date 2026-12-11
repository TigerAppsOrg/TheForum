"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavItemActive } from "~/components/layout/nav-items";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

const ITEM =
  "flex items-center justify-center text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean";

/**
 * A frosted turquoise bar only as tall as its icons, used on every page so the
 * nav looks the same throughout the app. Its turquoise fill and border match
 * the search bar, and a soft shadow sets it off from the page background.
 */
const ASIDE = cn(
  "top-4 left-4 w-[76px] py-5",
  "rounded-[20px] border border-forum-turquoise backdrop-blur-[25px]",
  // Same fill and border as the search bar (`SearchInput`), so they match.
  "bg-forum-turquoise-50",
  "shadow-[0_8px_24px_rgba(10,156,213,0.18),0_1px_2px_rgba(0,0,0,0.06)]",
);

/**
 * The floating left sidebar from the Figma, with icon-only navigation. Every
 * icon has an accessible name and a tooltip (with its "g then …" shortcut).
 * Log out lives in the header's account menu.
 */
export function FloatingSidebar() {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Primary"
      className={cn("fixed z-40 hidden flex-col items-center md:flex", ASIDE)}
    >
      <nav className="flex flex-col items-center gap-3">
        {NAV_ITEMS.map(({ href, icon: Icon, label, shortcut }) => {
          const active = isNavItemActive(pathname, href);
          return (
            <Tooltip key={href}>
              <TooltipTrigger asChild>
                <Link
                  href={href}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  aria-keyshortcuts={`g ${shortcut}`}
                  className={cn(
                    ITEM,
                    "size-12 rounded-[10px]",
                    // White marks the current page against the turquoise bar.
                    active ? "bg-white shadow-sm" : "hover:bg-white/50",
                  )}
                >
                  <Icon size={24} strokeWidth={active ? 2.4 : 2} aria-hidden />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={10}>
                {label}
                <span className="ml-2 font-dm-mono text-[10px] opacity-70">
                  G {shortcut.toUpperCase()}
                </span>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
    </aside>
  );
}
