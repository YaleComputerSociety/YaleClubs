"use client";

import { IEvent, Tag } from "@/lib/models/Event";
import { TagBlock } from "./TagBlock";
import EventLocation from "@/components/events/EventLocation";
import EventCoverImage from "@/components/events/EventCoverImage";
import { formatEventDateRange } from "@/lib/utils";
import { IClub } from "@/lib/models/Club";
import EventClubNames from "@/components/events/EventClubNames";

type FeaturedEventCardProps = {
  event: IEvent;
  onClick: () => void;
  clubsByName?: Map<string, IClub> | undefined;
  onClubClick?: ((club: IClub) => void) | undefined;
};

const FeaturedEventCard = ({ event, onClick, clubsByName, onClubClick }: FeaturedEventCardProps) => {
  return (
    <div className="relative w-full h-96 rounded-xl overflow-hidden cursor-pointer group" onClick={onClick}>
      <div className="absolute inset-0">
        <EventCoverImage
          src={event?.flyer}
          alt={event.imageAlt || "Event Flyer"}
          imageClassName="transition-transform duration-300 group-hover:scale-105"
          sizes="100vw"
          priority
        />
      </div>

      <>
        <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
      </>
      <div className="absolute inset-0 p-6 flex flex-col justify-end">
        <div className="text-3xl font-bold text-white  line-clamp-2">{event.name}</div>

        <EventClubNames
          names={event.clubs}
          clubsByName={clubsByName}
          onClubClick={onClubClick}
          className="text-lg font-semibold text-gray-200 line-clamp-1 mb-2"
          linkClassName="hover:underline hover:text-white"
        />

        <div className="flex flex-col text-sm text-white mb-2">
          <EventLocation event={event} className="truncate" />
          <div className="truncate">{formatEventDateRange(event.start, event.end)}</div>
        </div>
        <div className="flex gap-2 mb-3 overflow-x-auto scrollbar-hide whitespace-nowrap">
          {event.tags?.slice(0, 3).map((tag: Tag, index) => (
            <TagBlock key={index} tag={tag} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default FeaturedEventCard;
