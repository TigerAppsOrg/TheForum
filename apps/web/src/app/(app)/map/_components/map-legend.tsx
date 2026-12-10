import { cn } from "~/lib/utils";
import { MapPin } from "./map-pin";

const ENTRIES = [
  { label: "Now", isNow: true },
  { label: "Future", isNow: false },
];

/** Pin-colour key: a small white card beside the timeline, per the Figma. */
export function MapLegend({ className }: { className?: string }) {
  return (
    <ul
      aria-label="Map pin legend"
      className={cn(
        // Turquoise border matching the timeline's selected range and handles.
        "flex flex-col justify-center gap-[11px] rounded-[15px] border-2 border-forum-turquoise bg-white px-2.5 py-3",
        className,
      )}
    >
      {ENTRIES.map(({ label, isNow }) => (
        <li key={label} className="flex items-center gap-[11px] pr-3">
          {/* The map's own teardrop, without a count. */}
          <span aria-hidden className="contents">
            <MapPin isNow={isNow} height={22} />
          </span>
          <span className="font-dm-sans text-[14px] font-bold uppercase text-forum-dark-gray">
            {label}
          </span>
        </li>
      ))}
    </ul>
  );
}
