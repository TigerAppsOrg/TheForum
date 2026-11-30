import type { Metadata } from "next";
import { getMapEvents } from "~/actions/map";
import { TIMELINE_DAYS } from "./_lib/map-constants";
import { MapClient } from "./map-client";

export const metadata: Metadata = { title: "Map" };

export default async function MapPage() {
  const events = await getMapEvents({ days: TIMELINE_DAYS });
  return <MapClient initialEvents={events} />;
}
