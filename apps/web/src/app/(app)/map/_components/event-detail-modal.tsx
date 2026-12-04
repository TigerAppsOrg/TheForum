"use client";

import { X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { type EventDetail, getEvent, toggleRsvp, toggleSave } from "~/actions/events";
import { EventCard } from "~/components/events/event-card";
import { Button } from "~/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "~/components/ui/dialog";
import { buildGCalUrl } from "~/lib/calendar";
import { formatEventDateTime } from "~/lib/date-format";
import { formatEventLocation } from "~/lib/event-location";

interface EventDetailModalProps {
  eventId: string | null;
  onClose: () => void;
}

/**
 * The map's expanded event view.
 *
 * Renders the same `EventCard` the Explore feed uses, so an event looks
 * identical whether you found it in the feed or on the map. This previously
 * had a bespoke two-column layout, which meant the same event had two
 * different visual treatments depending on where you opened it.
 */
export function EventDetailModal({ eventId, onClose }: EventDetailModalProps) {
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [isLoading, startLoading] = useTransition();
  const [, startMutating] = useTransition();

  useEffect(() => {
    if (!eventId) {
      setEvent(null);
      return;
    }
    startLoading(async () => {
      setEvent(await getEvent(eventId));
    });
  }, [eventId]);

  const handleRsvp = () => {
    if (!event) return;
    setEvent({ ...event, isRsvped: !event.isRsvped });
    startMutating(async () => {
      const result = await toggleRsvp(event.id);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              isRsvped: result.rsvped,
              rsvpCount: result.count,
              attendees: result.attendees,
            }
          : prev,
      );
    });
  };

  const handleSave = () => {
    if (!event) return;
    setEvent({ ...event, isSaved: !event.isSaved });
    startMutating(async () => {
      const result = await toggleSave(event.id);
      setEvent((prev) => (prev ? { ...prev, isSaved: result.saved } : prev));
    });
  };

  return (
    <Dialog open={!!eventId} onOpenChange={(open) => !open && onClose()}>
      {/*
        A light gray scrim: the map (and the timeline below it) stays visible so
        you keep track of which pin you opened, but recedes so the card stands
        out. The card itself is the surface — no dialog chrome around it.
      */}
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-black/30"
        className="flex max-h-[85vh] flex-col gap-0 border-0 bg-transparent p-0 shadow-none sm:max-w-[560px]"
      >
        <DialogTitle className="sr-only">{event?.title ?? "Event details"}</DialogTitle>

        <div className="mb-1 flex justify-end">
          <DialogClose asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Close"
              className="bg-white/90 shadow-sm backdrop-blur-sm hover:bg-white"
            >
              <X className="text-forum-dark-gray" />
            </Button>
          </DialogClose>
        </div>

        {isLoading || !event ? (
          <output className="flex items-center justify-center rounded-xl bg-white py-20 shadow-2xl">
            <span className="flex flex-col items-center gap-2">
              <span className="size-6 animate-spin rounded-full border-2 border-forum-border border-t-forum-cerulean" />
              <span className="font-dm-sans text-xs text-forum-light-gray">Loading event</span>
            </span>
          </output>
        ) : (
          /*
            The card scrolls, not the dialog: its top (actions, org, title)
            and footer (Calendar, RSVP) stay pinned while the middle scrolls,
            and the close button stays in view. This wrapper only bounds the
            card's height and carries its shadow.
          */
          <div className="flex min-h-0 flex-1 flex-col rounded-[24px] shadow-2xl">
            <EventCard
              id={event.id}
              title={event.title}
              orgId={event.orgId}
              orgName={event.orgName}
              /*
               * The shared formatter, not a hand-rolled one. This built
               * "Wed, Aug 26 · 7:54 AM" while the feed built "Wed, Aug 26 at
               * 7:54 AM", so the same event read differently depending on where
               * you opened it — the exact thing this modal exists to avoid.
               */
              datetime={formatEventDateTime(event.datetime)}
              location={formatEventLocation(event)}
              locationText={event.locationText}
              description={event.description}
              tags={event.tags}
              rsvpCount={event.rsvpCount}
              attendees={event.attendees}
              friendsAttending={event.friendsAttending}
              isSaved={event.isSaved}
              isRsvped={event.isRsvped}
              /* The "+ Calendar" action the feed card has — `buildGCalUrl` was
               extracted here for this call site and then never wired up. */
              calendarUrl={buildGCalUrl({
                title: event.title,
                description: event.description,
                datetime: event.datetime,
                endDatetime: event.endDatetime,
                locationName: formatEventLocation(event),
              })}
              onSaveToggle={handleSave}
              onRsvpToggle={handleRsvp}
              source="map"
              fullDescription
              className="min-h-0"
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
