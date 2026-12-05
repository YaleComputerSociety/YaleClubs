import { IEvent } from "./models/Event";

export const getAdjustedNumMembers = (numMembers: number): string => {
  if (numMembers <= 15) {
    return "1 - 15";
  } else if (numMembers <= 30) {
    return "15 - 30";
  } else if (numMembers <= 50) {
    return "30 - 50";
  } else if (numMembers <= 100) {
    return "50 - 100";
  } else {
    return "100+";
  }
};

export const getAdjustedWebsite = (website: string | undefined): string => {
  if (!website) {
    return "No website";
  }
  return website.replace(/(^\w+:|^)\/\//, "");
};

export const dbDateToFrontendDate = (date: Date) => {
  const localDate = new Date(date);

  // Get the local time components
  const year = localDate.getFullYear();
  const month = (localDate.getMonth() + 1).toString().padStart(2, "0"); // Month is 0-indexed
  const day = localDate.getDate().toString().padStart(2, "0");
  const hours = localDate.getHours().toString().padStart(2, "0");
  const minutes = localDate.getMinutes().toString().padStart(2, "0");

  // Format in the 'YYYY-MM-DDTHH:mm' format
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export const getInstagramLink = (username: string | undefined): string => {
  if (!username) {
    return "";
  }

  const sanitizedUsername = username.startsWith("@") ? username.slice(1) : username;

  return `https://www.instagram.com/${sanitizedUsername}/`;
};

export const getModifiedInstagram = (username: string | undefined): string | undefined => {
  if (!username) {
    return undefined;
  }

  return username.startsWith("@") ? username : `@${username}`;
};

function formatDateTime(date: Date | string): string {
  const validDate = date instanceof Date ? date : new Date(date);

  if (isNaN(validDate.getTime())) {
    throw new Error("Invalid date format. Ensure 'start' is a valid date.");
  }

  const isoString = validDate.toISOString();
  return isoString.replace(/[-:]/g, "").split(".")[0] + "Z";
}

export function generateGoogleCalendarLink(event: IEvent): string {
  const baseUrl = "https://calendar.google.com/calendar/render?action=TEMPLATE";

  const startDate = new Date(event.start);
  let endDate = event.end ? new Date(event.end) : new Date(NaN);
  if (isNaN(endDate.getTime()) || endDate <= startDate) {
    // One hour long by default when there's no valid end time.
    endDate = new Date(startDate);
    endDate.setHours(startDate.getHours() + 1);
  }

  const params = new URLSearchParams({
    text: event.name,
    details: event.description || "",
    // For hidden YaleConnect locations, put the event page link in the calendar entry instead.
    location: (event.locationHidden ? event.externalLink : event.location) || "",
    dates: formatDateTime(event.start) + "/" + formatDateTime(endDate),
  });

  if (event.registrationLink) {
    params.set("details", `${event.description || ""}\nRegistration Link: ${event.registrationLink}`);
  }

  return `${baseUrl}&${params.toString()}`;
}

export const objectToFormData = (formDataObject: Record<string, any>): FormData => {
  const formData = new FormData();

  Object.entries(formDataObject).forEach(([key, value]) => {
    if (value === undefined || value === null) return;

    if (value instanceof File) {
      formData.append(key, value); // Directly append file
    } else if (Array.isArray(value)) {
      if (typeof value[0] === "object") {
        // Handle list of objects (serialize as JSON string)
        formData.append(key, JSON.stringify(value));
      } else {
        // Handle list of primitives (like enums or strings)
        value.forEach((item, index) => {
          formData.append(`${key}[${index}]`, item.toString());
        });
      }
    } else if (typeof value === "object") {
      formData.append(key, JSON.stringify(value)); // Serialize nested objects
    } else {
      formData.append(key, value.toString()); // Convert numbers, enums, and other primitives to strings
    }
  });
  return formData;
};

/**
 * Formats an event's time as e.g. "7:00 PM – 9:00 PM", or with dates when it spans days:
 * "Aug 29, 9:00 AM – Dec 19, 12:00 PM". Without an end time it returns just the start time.
 */
/**
 * An event's date and time with its end, for cards:
 * - one day:   "Dec 1, 2026, 6:00 PM – 8:00 PM"
 * - many days: "Aug 29, 9:00 AM – Dec 19, 12:00 PM" (years shown when not this year, or when they differ)
 * - no end:    "Dec 1, 2026, 6:00 PM"
 */
export function formatEventDateRange(start: Date | string, end?: Date | string, now: Date = new Date()): string {
  const s = new Date(start);
  const e = end ? new Date(end) : undefined;
  const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const day = (d: Date, withYear: boolean) =>
    d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
  if (!e || isNaN(e.getTime()) || e <= s) return `${day(s, true)}, ${time(s)}`;
  if (s.toDateString() === e.toDateString()) return `${day(s, true)}, ${time(s)} – ${time(e)}`;
  const showYears = s.getFullYear() !== e.getFullYear() || s.getFullYear() !== now.getFullYear();
  return `${day(s, showYears)}, ${time(s)} – ${day(e, showYears)}, ${time(e)}`;
}

/**
 * Just the hours of an event, without dates, e.g. "9:00 AM – 12:00 PM" (or the start time
 * alone when there is no end). Used for live events, which show a LIVE badge instead of dates.
 */
export function formatEventHours(start: Date | string, end?: Date | string): string {
  const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const s = new Date(start);
  const e = end ? new Date(end) : undefined;
  if (!e || isNaN(e.getTime()) || e <= s) return time(s);
  return `${time(s)} – ${time(e)}`;
}

export function formatEventTimeRange(start: Date | string, end?: Date | string): string {
  const s = new Date(start);
  const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const e = end ? new Date(end) : undefined;
  if (!e || isNaN(e.getTime()) || e <= s) return time(s);
  if (s.toDateString() === e.toDateString()) return `${time(s)} – ${time(e)}`;
  const dateTime = (d: Date) =>
    d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return `${dateTime(s)} – ${dateTime(e)}`;
}
