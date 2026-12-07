"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

/**
 * Sits beside a search bar and clears every filter on the page — search text,
 * topics, Friends Going, Happening Now and dates. Disabled when nothing is set,
 * so it also shows at a glance whether the list is filtered.
 */
export function ResetFiltersButton({
  onReset,
  disabled,
  className,
}: {
  onReset: () => void;
  disabled: boolean;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A span keeps the tooltip working while the button is disabled. */}
        <span className="inline-flex shrink-0">
          <Button
            type="button"
            variant="outline"
            aria-label="Reset all filters"
            disabled={disabled}
            onClick={onReset}
            className={cn(
              "shrink-0 border-forum-border bg-white text-forum-cerulean shadow-sm hover:bg-forum-turquoise/20 hover:text-forum-cerulean",
              className,
            )}
          >
            <RotateCcw aria-hidden />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {disabled ? "No filters applied" : "Reset all filters"}
      </TooltipContent>
    </Tooltip>
  );
}
