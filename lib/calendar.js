// Google Calendar sync for approved call bookings.
//
// Two tiers:
//  1. Full automatic sync — when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET /
//     GOOGLE_REFRESH_TOKEN are configured on the host (Netlify env vars),
//     approving a booking in the admin panel inserts the event directly
//     into the owner's main Google Calendar (GOOGLE_CALENDAR_ID, default
//     "primary") via the Calendar API, and rejecting deletes it again.
//  2. One-click fallback — when those env vars are absent, approval stores
//     a calendar.google.com template URL on the booking; the admin panel
//     shows an "Add to Google Calendar" link that opens in the owner's
//     signed-in browser, ready to save to the main account.
//
// No attendee invitation is sent (sendUpdates=none): visitor notification
// email is a separate, later step. All wall-clock -> UTC conversion uses
// the slot's own IANA timezone so appointments land at the advertised time.

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars";
export const DEFAULT_TIMEZONE = "Africa/Algiers";

export function calendarConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN,
  );
}

function calendarId() {
  return process.env.GOOGLE_CALENDAR_ID || "primary";
}

/** Offset (ms) of `tz` at instant `utcMs`: local-as-UTC minus true UTC. */
function tzOffsetMs(utcMs, tz) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour) % 24, Number(parts.minute), Number(parts.second),
  );
  return asUtc - utcMs;
}

/** Interpret "YYYY-MM-DD" + "HH:MM" as wall time in `tz`, return the UTC Date. */
export function zonedTimeToUtc(dateStr, timeStr, tz = DEFAULT_TIMEZONE) {
  const [y, mo, d] = String(dateStr).split("-").map(Number);
  const [h, mi] = String(timeStr).split(":").map(Number);
  if (![y, mo, d, h, mi].every(Number.isFinite)) throw new Error(`invalid slot date/time: ${dateStr} ${timeStr}`);
  let utc = Date.UTC(y, mo - 1, d, h, mi);
  utc -= tzOffsetMs(utc, tz);
  const want = Date.UTC(y, mo - 1, d, h, mi);
  const got = utc + tzOffsetMs(utc, tz);
  utc += want - got;
  return new Date(utc);
}

/** Start/end UTC Dates for a booking-like {slotDate, slotTime, slotEndTime, slotTimezone}. */
export function slotDateRange(booking) {
  const tz = booking?.slotTimezone || DEFAULT_TIMEZONE;
  const start = zonedTimeToUtc(booking.slotDate, booking.slotTime, tz);
  const endTime = booking?.slotEndTime && /^\d{2}:\d{2}$/.test(booking.slotEndTime)
    ? booking.slotEndTime
    : null;
  let end;
  if (endTime) {
    end = zonedTimeToUtc(booking.slotDate, endTime, tz);
    if (end <= start) end = new Date(end.getTime() + 24 * 3600 * 1000);
  } else {
    end = new Date(start.getTime() + 60 * 60 * 1000);
  }
  return { start, end, tz };
}

/** End instant for a raw availability slot (used by lib/bookings.js). */
export function slotEndDate(slot) {
  const tz = slot?.timezone || DEFAULT_TIMEZONE;
  const start = zonedTimeToUtc(slot.date, slot.time, tz);
  if (slot?.endTime && /^\d{2}:\d{2}$/.test(slot.endTime)) {
    const end = zonedTimeToUtc(slot.date, slot.endTime, tz);
    return end > start ? end : new Date(end.getTime() + 24 * 3600 * 1000);
  }
  const mins = Number(slot?.durationMinutes) > 0 ? Number(slot.durationMinutes) : 60;
  return new Date(start.getTime() + mins * 60000);
}

const basicUtc = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function eventSummary(booking) {
  return `${booking?.serviceLabel || "Call"} — call with ${booking?.name || "visitor"}`;
}

export function eventDescription(booking) {
  const lines = [
    `Booking ${booking?.ref || ""} via the portfolio contact page.`,
    `Name: ${booking?.name || ""}`,
    `Email: ${booking?.email || ""}`,
    booking?.organisation ? `Organisation: ${booking.organisation}` : null,
    `Service: ${booking?.serviceLabel || booking?.serviceKey || ""}`,
    "",
    booking?.message || "",
  ].filter((v) => v !== null);
  return lines.join("\n");
}

/** One-click "add to Google Calendar" template URL (fallback tier). */
export function buildTemplateUrl(booking) {
  const { start, end } = slotDateRange(booking);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: eventSummary(booking),
    dates: `${basicUtc(start)}/${basicUtc(end)}`,
    details: eventDescription(booking),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

async function accessToken() {
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    grant_type: "refresh_token",
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`);
  const data = await res.json();
  if (!data?.access_token) throw new Error("Google token exchange returned no access token");
  return data.access_token;
}

/** Insert the approved booking into the owner's Google Calendar. */
export async function createCalendarEvent(booking) {
  if (!calendarConfigured()) return { ok: false, error: "google-not-configured" };
  try {
    const token = await accessToken();
    const { start, end, tz } = slotDateRange(booking);
    const res = await fetch(`${CALENDAR_API}/${encodeURIComponent(calendarId())}/events?sendUpdates=none`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        summary: eventSummary(booking),
        description: eventDescription(booking),
        start: { dateTime: start.toISOString(), timeZone: tz },
        end: { dateTime: end.toISOString(), timeZone: tz },
      }),
    });
    if (!res.ok) return { ok: false, error: `calendar insert failed (${res.status})` };
    const data = await res.json().catch(() => ({}));
    return { ok: true, eventId: data.id || "", htmlLink: data.htmlLink || "" };
  } catch (e) {
    return { ok: false, error: String(e?.message || e).slice(0, 200) };
  }
}

/** Remove a previously synced event (best effort). */
export async function deleteCalendarEvent(eventId) {
  if (!calendarConfigured() || !eventId) return { ok: false, error: "no-event-or-not-configured" };
  try {
    const token = await accessToken();
    const res = await fetch(
      `${CALENDAR_API}/${encodeURIComponent(calendarId())}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
    );
    return res.ok || res.status === 404 ? { ok: true } : { ok: false, error: `calendar delete failed (${res.status})` };
  } catch (e) {
    return { ok: false, error: String(e?.message || e).slice(0, 200) };
  }
}
