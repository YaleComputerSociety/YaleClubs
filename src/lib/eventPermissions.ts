import Club, { ClubLeader } from "@/lib/models/Club";

/**
 * Who may manage events:
 * - create: an admin, or a leader of the event's one hosting club (events have a single host club);
 * - edit / delete: an admin, or a leader of any club the event (as stored) lists. Imported or older
 *   events can list several clubs, and a leader of any of them may manage it.
 * Checks always use the stored event, never the clubs a request claims.
 */

const normalizeEmail = (email?: string) => email?.trim().toLowerCase() ?? "";

export function leadsClub(club: { leaders?: ClubLeader[] } | null | undefined, email?: string): boolean {
  const target = normalizeEmail(email);
  return !!target && !!club?.leaders?.some((leader) => normalizeEmail(leader.email) === target);
}

/** The single hosting club named in a request, or null unless `clubs` is exactly one non-empty name. */
export function singleHostClub(clubs: unknown): string | null {
  if (!Array.isArray(clubs) || clubs.length !== 1) return null;
  const [name] = clubs;
  return typeof name === "string" && name.trim() ? name : null;
}

/** Whether a request's `clubs` names the same clubs the event already has (order ignored). */
export function sameClubs(current: string[], requested: unknown): boolean {
  if (!Array.isArray(requested)) return false;
  const a = new Set(current);
  const b = new Set(requested);
  return a.size === b.size && [...a].every((club) => b.has(club));
}

type Check = { ok: true } | { ok: false; status: number; error: string };

/** May this user create an event hosted by `clubs`? */
export async function checkCanCreate(clubs: unknown, user: { email?: string; role?: string }): Promise<Check> {
  const hostClub = singleHostClub(clubs);
  if (!hostClub) return { ok: false, status: 400, error: "An event must have exactly one hosting club." };
  const club = await Club.findOne({ name: hostClub });
  if (!club) return { ok: false, status: 404, error: `Club ${hostClub} not found` };
  if (user.role !== "admin" && !leadsClub(club, user.email)) {
    return { ok: false, status: 403, error: `You must be a leader of ${hostClub} to post its events.` };
  }
  return { ok: true };
}

/** May this user edit or delete an event that (as stored) lists `eventClubs`? */
export async function checkCanManage(eventClubs: string[], user: { email?: string; role?: string }): Promise<Check> {
  if (user.role === "admin") return { ok: true };
  const names = (eventClubs ?? []).filter((name) => typeof name === "string");
  const clubs = names.length ? await Club.find({ name: { $in: names } }) : [];
  if (clubs.some((club: { leaders?: ClubLeader[] }) => leadsClub(club, user.email))) return { ok: true };
  return { ok: false, status: 403, error: "You must be a leader of this event's club to change it." };
}
