import { MapPin } from "lucide-react";
import { cn } from "~/lib/utils";
import { FUTURE_COLOR, NOW_COLOR } from "../_lib/map-constants";

const ENTRIES = [
  { label: "Now", color: NOW_COLOR },
  { label: "Future", color: FUTURE_COLOR },
];

/** Pin-colour key: a small white card beside the timeline, per the Figma. */
export function MapLegend({ className }: { className?: string }) {
  return (
    <ul
      aria-label="Map pin legend"
      className={cn(
        "flex flex-col justify-center gap-[11px] rounded-[15px] bg-white px-2.5 py-3",
        "shadow-[10px_10px_5px_rgba(0,0,0,0.1)]",
        className,
      )}
    >
      {ENTRIES.map(({ label, color }) => (
        <li key={label} className="flex items-center gap-[11px] pr-3">
          {/* A white stroke on a white card leaves the filled teardrop with a
              white centre dot — the map's pin silhouette. */}
          <MapPin aria-hidden size={18} fill={color} stroke="white" strokeWidth={1.5} />
          <span className="font-dm-sans text-[14px] font-bold uppercase text-forum-dark-gray">
            {label}
          </span>
        </li>
      ))}
    </ul>
  );
}
