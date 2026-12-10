"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavItemActive } from "~/components/layout/nav-items";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

const ITEM =
  "flex items-center justify-center text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean";

/**
 * A frosted-glass bar (a 50% pale-turquoise wash over a 25px backdrop blur)
 * only as tall as its icons, used on every page so the nav looks the same
 * throughout the app.
 */
const ASIDE = cn(
  "top-4 left-4 w-[76px] py-5",
  "rounded-[20px] border border-white/40 backdrop-blur-[25px]",
  "bg-[linear-gradient(rgba(236,252,252,0.5),rgba(236,252,252,0.5)),linear-gradient(rgba(162,239,240,0.2),rgba(162,239,240,0.2))]",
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
                    active ? "bg-forum-turquoise shadow-sm" : "hover:bg-white/80",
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
