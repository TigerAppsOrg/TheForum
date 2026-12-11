"use client";

import { Search } from "lucide-react";
import type * as React from "react";

import { cn } from "~/lib/utils";

/**
 * Standard search field: the Figma pill (44px, pale turquoise, blue icon).
 *
 * `label` is required and rendered visually hidden — a placeholder is not an
 * accessible name.
 */
export function SearchInput({
  className,
  inputClassName,
  label,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & {
  label: string;
  /** Classes for the `<input>` itself; `className` styles the pill around it. */
  inputClassName?: string;
}) {
  return (
    <div
      className={cn(
        // Figma pill: pale turquoise fill, blue icon; turns white with a cerulean
        // ring while focused so the caret and text stay high-contrast.
        "flex h-11 items-center gap-2.5 rounded-full border border-forum-turquoise bg-forum-turquoise-50 px-4",
        "transition-colors focus-within:border-forum-cerulean focus-within:bg-white",
        className,
      )}
    >
      <Search size={17} strokeWidth={2.2} aria-hidden className="shrink-0 text-forum-cerulean" />
      <input
        type="search"
        aria-label={label}
        className={cn(
          "min-w-0 flex-1 bg-transparent font-dm-sans text-[14px] text-black outline-none",
          "placeholder:text-forum-dark-gray/70",
          // Hide WebKit's built-in clear affordance; it clashes with the border.
          "[&::-webkit-search-cancel-button]:appearance-none",
          inputClassName,
        )}
        {...props}
      />
    </div>
  );
}
