import Image from "next/image";
import { IEvent } from "@/lib/models/Event";

type EventCardProps = {
  event: IEvent;
  /** The hosting club's logo, when it is one of our clubs. */
  clubLogo?: string | undefined;
  onClick: () => void;
};

const EventCard = ({ event, clubLogo, onClick }: EventCardProps) => {
  const start = new Date(event.start);
  return (
    <button type="button" className="event-card" onClick={onClick}>
      <div className="event-card-image">
        <Image
          src={event.flyer?.trim() || "/assets/default-background.png"}
          alt=""
          fill
          // Loads as it nears the screen, at the card's width: two across on phones, ~193-240px wide otherwise.
          sizes="(max-width: 700px) 50vw, 240px"
        />
      </div>
      <div className="event-card-body">
        {event.clubs?.length > 0 && (
          <div className="event-card-club">
            {clubLogo && (
              // eslint-disable-next-line @next/next/no-img-element -- a 12px logo; no need for the image optimizer
              <img src={clubLogo} alt="" loading="lazy" />
            )}
            <span>{event.clubs.join(" × ")}</span>
          </div>
        )}
        <h3 className="event-card-title">{event.name}</h3>
        <div className="event-card-when">
          <time dateTime={start.toISOString()}>
            {start.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </time>
          {event.location && <span>{event.location}</span>}
        </div>
      </div>
      {event.tags && event.tags.length > 0 && (
        <div className="event-card-tags">
          {event.tags.slice(0, 2).map((tag) => (
            <span key={tag} className="event-tag">
              {tag}
            </span>
          ))}
        </div>
      )}
    </button>
  );
};
export default EventCard;
