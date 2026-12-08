"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavItemActive } from "~/components/layout/nav-items";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

const ITEM =
  "flex items-center justify-center text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forum-cerulean";

const VARIANT_STYLES = {
  /** Docked beside page content: a tall card with a turquoise → blush gradient. */
  default: {
    aside: cn(
      "top-4 bottom-4 left-4 w-[76px] py-5",
      "rounded-[28px] border border-white/80",
      "bg-[linear-gradient(180deg,#d9f7f7_0%,#f2fcfc_38%,#fffafa_72%,#fff0f5_100%)]",
      "shadow-[0_10px_30px_rgba(10,156,213,0.12),0_1px_2px_rgba(0,0,0,0.04)]",
    ),
    nav: "gap-3",
    item: "size-12 rounded-[16px]",
  },
  /**
   * Hovering over a full-bleed canvas (the map): a frosted-glass bar — a 50%
   * pale-turquoise wash over a 25px backdrop blur — only as tall as its icons.
   * Its inset, width, padding and item spacing match `default`, so the icons
   * sit in exactly the same spots as on every other page.
   */
  floating: {
    aside: cn(
      "top-4 left-4 w-[76px] py-5",
      // The 1px border matches `default`'s, keeping the icons pixel-aligned.
      "rounded-[20px] border border-white/40 backdrop-blur-[25px]",
      "bg-[linear-gradient(rgba(236,252,252,0.5),rgba(236,252,252,0.5)),linear-gradient(rgba(162,239,240,0.2),rgba(162,239,240,0.2))]",
    ),
    nav: "gap-3",
    item: "size-12 rounded-[10px]",
  },
} as const;

/**
 * The floating left sidebar from the Figma, with icon-only navigation. Every
 * icon has an accessible name and a tooltip (with its "g then …" shortcut).
 * Log out lives in the header's account menu.
 */
export function FloatingSidebar({ variant = "default" }: { variant?: "default" | "floating" }) {
  const pathname = usePathname();
  const styles = VARIANT_STYLES[variant];

  return (
    <aside
      aria-label="Primary"
      className={cn("fixed z-40 hidden flex-col items-center md:flex", styles.aside)}
    >
      <nav className={cn("flex flex-col items-center", styles.nav)}>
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
                    styles.item,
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
