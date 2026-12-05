import { Fragment } from "react";
import { IClub } from "@/lib/models/Club";

type EventClubNamesProps = {
  names?: string[] | undefined;
  /** Clubs on YaleClubs by name. Names found here can be clicked to open the club. */
  clubsByName?: Map<string, IClub> | undefined;
  onClubClick?: ((club: IClub) => void) | undefined;
  className?: string | undefined;
  /** Classes for a clickable name. */
  linkClassName?: string | undefined;
};

/**
 * An event's host clubs, joined with " x ". A name that matches a club on YaleClubs is a button
 * that opens that club's info; other names (e.g. YaleConnect groups not on YaleClubs) are text.
 * Clicking a name doesn't also open the event.
 */
export default function EventClubNames({
  names,
  clubsByName,
  onClubClick,
  className = "",
  linkClassName = "hover:underline hover:text-purple-600",
}: EventClubNamesProps) {
  if (!names?.length) return <div className={className}>No clubs listed</div>;

  return (
    <div className={className}>
      {names.map((name, index) => {
        const club = clubsByName?.get(name);
        return (
          <Fragment key={`${name}-${index}`}>
            {index > 0 && " x "}
            {club && onClubClick ? (
              <button
                type="button"
                className={`inline text-left ${linkClassName}`}
                title={`See ${name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onClubClick(club);
                }}
              >
                {name}
              </button>
            ) : (
              <span>{name}</span>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
