"use client";

import { SearchInput } from "~/components/common/search-input";

interface MapSearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function MapSearchBar({ value, onChange }: MapSearchBarProps) {
  return (
    <SearchInput
      label="Search events or locations on the map"
      placeholder="Search events or locations"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      // Figma searchbar: a near-white rounded rectangle with a soft offset
      // shadow, hovering over the map.
      className="h-[42px] rounded-[15px] border-forum-bg bg-forum-bg pr-[22px] pl-[17px] shadow-[5px_5px_5px_rgba(0,0,0,0.05)]"
      inputClassName="text-[16px] md:text-[18px] placeholder:text-forum-dark-gray"
    />
  );
}
