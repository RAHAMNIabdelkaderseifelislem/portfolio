// Booking / enquiry requests behind the contact form.
//
// Visitor submissions (email-mode enquiries and call requests) are stored
// separately from the content document, in the same Blobs store under the
// "bookings" key (in-memory fallback locally, via lib/store.js). The admin
// panel lists them for approval; approving a call request syncs it to the
// owner's Google Calendar (see lib/calendar.js).
//
// Slot holding rule: a call slot is unavailable while any non-rejected
// request references it — a fresh "new" request already holds the slot, so
// two visitors cannot request the same appointment. Rejecting frees it.

import { storeGetJson, storeSetJson } from "./store.js";
import { zonedTimeToUtc, slotEndDate } from "./calendar.js";

const BOOKINGS_STORE = "portfolio";
const BOOKINGS_KEY = "bookings";

export const BOOKING_MODES = ["email", "call"];
export const BOOKING_STATUSES = ["new", "approved", "rejected"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function newId() {
  try { return globalThis.crypto.randomUUID(); } catch { return `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`; }
}

function newRef() {
  const rand = Math.random().toString(36).replace(/[^A-Z0-9]/gi, "").toUpperCase();
  return `BK-${(rand + "000000").slice(0, 6)}`;
}

/** Does a slot apply to the given service key? Empty `services` means all. */
export function slotApplies(slot, serviceKey) {
  const services = Array.isArray(slot?.services) ? slot.services.filter(Boolean) : [];
  return services.length === 0 || services.includes(serviceKey);
}

/** End "HH:MM" for a slot (explicit endTime wins, else start + duration). */
export function slotEndTime(slot) {
  if (slot?.endTime && /^\d{2}:\d{2}$/.test(slot.endTime)) return slot.endTime;
  const [h, m] = String(slot?.time || "10:00").split(":").map(Number);
  const total = (Number.isFinite(h) ? h : 10) * 60 + (Number.isFinite(m) ? m : 0) + (Number(slot?.durationMinutes) > 0 ? Number(slot.durationMinutes) : 60);
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** Is this slot already held by a live request (new/approved call)? */
export function slotIsHeld(bookings, slotId) {
  return (bookings || []).some(
    (b) => b?.slotId === slotId && b?.mode === "call" && (b?.status === "new" || b?.status === "approved"),
  );
}

/** True once the slot's start instant (in its own timezone) has passed. */
export function slotIsPast(slot, now = new Date()) {
  try {
    return zonedTimeToUtc(String(slot.date), String(slot.time), slot.timezone || "Africa/Algiers").getTime() <= now.getTime();
  } catch {
    return String(slot?.date || "") < now.toISOString().slice(0, 10);
  }
}

/**
 * Validate + normalise a public submission. Pure (no storage access) so it
 * can be unit-tested; `inquiryTypes`/`slots` come from the content document.
 * Returns { ok:true, value } or { ok:false, error }.
 */
export function validateBookingInput(input, { inquiryTypes = [], slots = [], now = new Date() } = {}) {
  const fail = (error) => ({ ok: false, error });
  const name = String(input?.name || "").trim();
  const email = String(input?.email || "").trim().toLowerCase();
  const organisation = String(input?.organisation || "").trim().slice(0, 160);
  const serviceKey = String(input?.serviceKey || "").trim();
  const mode = String(input?.mode || "").trim();
  const message = String(input?.message || "").trim();

  if (name.length < 2 || name.length > 120) return fail("Please enter your full name.");
  if (!EMAIL_RE.test(email) || email.length > 254) return fail("Please enter a valid email address.");
  const type = inquiryTypes.find((t) => t?.key === serviceKey);
  if (!type) return fail("Please choose a service.");
  if (!BOOKING_MODES.includes(mode)) return fail("Please choose how I should reply: by email or a call.");
  if (message.length < 10 || message.length > 4000) return fail("Please write a little more about your request (at least a sentence or two).");

  let slot = null;
  if (mode === "call") {
    const slotId = String(input?.slotId || "").trim();
    if (!slotId) return fail("Please pick an open date for your call.");
    slot = (slots || []).find((s) => s?.id === slotId) || null;
    if (!slot) return fail("That date is no longer available — please pick another slot.");
    if (!slotApplies(slot, serviceKey)) return fail("That date is not open for this service — please pick another slot.");
    if (slotIsPast(slot, now)) return fail("That date has passed — please pick another slot.");
  }

  return {
    ok: true,
    value: {
      name,
      email,
      organisation,
      serviceKey,
      serviceLabel: type.label,
      mode,
      slotId: slot ? slot.id : "",
      slotDate: slot ? String(slot.date) : "",
      slotTime: slot ? String(slot.time) : "",
      slotTimezone: slot ? String(slot.timezone || "Africa/Algiers") : "",
      slotEndTime: slot ? slotEndTime(slot) : "",
      message,
    },
  };
}

export async function listBookings() {
  const doc = await storeGetJson(BOOKINGS_STORE, BOOKINGS_KEY).catch(() => null);
  const list = Array.isArray(doc?.bookings) ? doc.bookings : [];
  return [...list].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

async function saveBookings(list) {
  await storeSetJson(BOOKINGS_STORE, BOOKINGS_KEY, { bookings: list });
}

export async function createBooking(value) {
  const now = new Date().toISOString();
  const booking = {
    id: newId(),
    ref: newRef(),
    ...value,
    status: "new",
    calendarStatus: value.mode === "call" ? "pending-approval" : "none",
    calendarEventId: "",
    calendarHtmlLink: "",
    calendarTemplateUrl: "",
    createdAt: now,
    updatedAt: now,
  };
  const list = await listBookings();
  list.unshift(booking);
  await saveBookings(list);
  return booking;
}

/** Load, mutate one booking via `mutate(draft)`, persist, return it (or null). */
export async function mutateBooking(id, mutate) {
  const list = await listBookings();
  const idx = list.findIndex((b) => b?.id === id);
  if (idx === -1) return null;
  const draft = { ...list[idx] };
  const result = mutate(draft);
  draft.updatedAt = new Date().toISOString();
  list[idx] = draft;
  await saveBookings(list);
  return result === undefined ? draft : result;
}

export { slotEndDate };
