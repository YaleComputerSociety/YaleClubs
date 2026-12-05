import { IEvent, Tag } from "@/lib/models/Event";
import { TagBlock } from "./TagBlock";
import EventLocation from "@/components/events/EventLocation";
import EventCoverImage, { EVENT_BANNER_RATIO } from "@/components/events/EventCoverImage";
import { formatEventDateRange } from "@/lib/utils";
import { IClub } from "@/lib/models/Club";
import EventClubNames from "@/components/events/EventClubNames";

type EventCardProps = {
  event: IEvent;
  onClick: () => void;
  /** Clubs by name, so a host club's name can open that club. */
  clubsByName?: Map<string, IClub> | undefined;
  onClubClick?: ((club: IClub) => void) | undefined;
};

const EventCard = ({ event, onClick, clubsByName, onClubClick }: EventCardProps) => {
  return (
    <div onClick={onClick} className="flex flex-col cursor-pointer rounded-lg">
      <EventCoverImage
        src={event.flyer}
        alt={event.imageAlt || "Event Flyer"}
        ratio={EVENT_BANNER_RATIO}
        className="mb-4 rounded-xl border border-gray-100"
        sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw"
        priority
      />

      <div className="flex flex-col gap-y-1">
        <div className="text-lg font-semibold line-clamp-1">{event.name}</div>
        <EventClubNames
          names={event.clubs}
          clubsByName={clubsByName}
          onClubClick={onClubClick}
          className="text-sm font-bold text-gray-600 line-clamp-1"
        />

        <div className="flex flex-col text-sm mb-2">
          <EventLocation event={event} className="truncate" />
          <div className="truncate">{formatEventDateRange(event.start, event.end)}</div>
        </div>
        <div className="flex gap-1 scrollbar-hide overflow-x-auto">
          {event.tags?.slice(0, 2).map((tag: Tag, index) => (
            <TagBlock key={index} tag={tag} />
          ))}
        </div>
      </div>
    </div>
  );
};
export default EventCard;
