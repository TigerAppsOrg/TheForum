import { FUTURE_COLOR, NOW_COLOR } from "../_lib/map-constants";

interface MapPinProps {
  isNow: boolean;
  /** Events at this location, shown in the pin's white centre. Omit for a bare pin (the legend). */
  count?: number;
  isSelected?: boolean;
  /** Rendered height in px; the width follows the 40×50 artwork. */
  height?: number;
}

/** An upside-down teardrop: a round head (r=17 at 20,19) tapering to a point at (20,48). */
const TEARDROP = "M20 48C20 48 3 31.5 3 19A17 17 0 1 1 37 19C37 31.5 20 48 20 48Z";
const HEAD = { cx: 20, cy: 19 };

/**
 * A location's map marker: a teardrop in the Now (coral) or Future (cerulean)
 * colour with a white outline, and the number of events there in a white circle
 * inside it. Anchored at its tip, so the point sits on the location.
 */
export function MapPin({ isNow, count, isSelected, height = 44 }: MapPinProps) {
  const color = isNow ? NOW_COLOR : FUTURE_COLOR;
  const width = (height * 40) / 50;
  const label =
    count !== undefined
      ? `${count} event${count === 1 ? "" : "s"}, ${isNow ? "happening now" : "upcoming"}`
      : isNow
        ? "Happening now"
        : "Upcoming";
  const digits = count === undefined ? 0 : String(count).length;
  const fontSize = digits >= 3 ? 10 : digits === 2 ? 13 : 15;

  return (
    <div
      className="relative"
      style={{
        width,
        height,
        filter: isSelected
          ? `drop-shadow(0 0 6px ${color}99)`
          : "drop-shadow(0 1px 3px rgba(0,0,0,0.3))",
        transform: isSelected ? "scale(1.15)" : "scale(1)",
        transformOrigin: "bottom center",
        transition: "transform 150ms ease, filter 150ms ease",
      }}
    >
      {/* A soft pulse around the head while something here is on right now. */}
      {isNow && count !== undefined && (
        <div
          aria-hidden
          className="absolute animate-ping rounded-full"
          style={{
            width: width * 0.85,
            height: width * 0.85,
            left: width * 0.075,
            top: (height * HEAD.cy) / 50 - width * 0.425,
            backgroundColor: `${color}26`,
            border: `1px solid ${color}40`,
          }}
        />
      )}
      <svg
        width={width}
        height={height}
        viewBox="0 0 40 50"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={label}
        className="relative overflow-visible"
      >
        <title>{label}</title>
        <path d={TEARDROP} fill={color} stroke="white" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx={HEAD.cx} cy={HEAD.cy} r={count !== undefined ? 11 : 6} fill="white" />
        {count !== undefined && (
          <text
            x={HEAD.cx}
            y={HEAD.cy + 0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill="black"
            fontSize={fontSize}
            fontWeight="700"
            fontFamily="var(--font-dm-sans), system-ui, sans-serif"
          >
            {count}
          </text>
        )}
      </svg>
    </div>
  );
}
