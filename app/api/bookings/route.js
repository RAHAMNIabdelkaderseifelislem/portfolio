import { NextResponse } from "next/server";
import { getPublicContent } from "../../../lib/content";
import { requireAdmin } from "../../../lib/auth";
import {
  createBooking, listBookings, mutateBooking,
  slotIsHeld, validateBookingInput,
} from "../../../lib/bookings";
import { buildTemplateUrl, calendarConfigured, createCalendarEvent, deleteCalendarEvent } from "../../../lib/calendar";

export const dynamic = "force-dynamic";

const json = (data, status = 200) =>
  NextResponse.json(data, {
    status: typeof status === "number" ? status : status?.status || 200,
    headers: { "Cache-Control": "no-store" },
  });

/** Admin: list every enquiry/call request (newest first) for the approvals panel. */
export async function GET(req) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return json({ error: auth.error }, { status: auth.status });
  const bookings = await listBookings().catch(() => []);
  return json({ bookings, calendarConfigured: calendarConfigured() });
}

/**
 * Public: submit an enquiry (mode "email") or a call request (mode "call").
 * Call requests hold their slot immediately (see lib/bookings.js) and wait
 * for admin approval; approving syncs them to Google Calendar.
 */
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON." }, { status: 400 }); }
  // Honeypot: bots that fill the hidden field get a polite fake success.
  if (String(body?.website || "").trim()) return json({ ok: true, ref: "" }, { status: 201 });

  const content = await getPublicContent().catch(() => null);
  if (!content) return json({ error: "Service unavailable — please email directly instead." }, { status: 503 });

  const check = validateBookingInput(body, {
    inquiryTypes: content.inquiryTypes || [],
    slots: content.availabilitySlots || [],
  });
  if (!check.ok) return json({ error: check.error }, { status: 400 });

  const existing = await listBookings().catch(() => []);
  if (check.value.mode === "call" && slotIsHeld(existing, check.value.slotId)) {
    return json({ error: "slot-taken" }, { status: 409 });
  }

  let booking = await createBooking(check.value);
  if (booking.mode === "call") {
    const templateUrl = buildTemplateUrl(booking);
    booking = (await mutateBooking(booking.id, (d) => { d.calendarTemplateUrl = templateUrl; })) || booking;
  }
  return json({ ok: true, ref: booking.ref, status: booking.status }, { status: 201 });
}

/**
 * Admin: approve / reject a request.
 * Approve (call): inserts the event into the owner's Google Calendar when
 * the API credentials are configured, otherwise stores the one-click
 * template URL for the admin panel. Reject after approval deletes the
 * synced event (best effort) and frees the slot.
 */
export async function PATCH(req) {
  const auth = await requireAdmin(req, { mutating: true });
  if (!auth.ok) return json({ error: auth.error }, { status: auth.status });
  let body;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON." }, { status: 400 }); }
  const id = String(body?.id || "");
  const action = body?.action === "reject" || body?.status === "rejected" ? "reject"
    : body?.action === "approve" || body?.status === "approved" ? "approve" : "";
  if (!id || !action) return json({ error: "Missing booking id or action." }, { status: 400 });

  const bookings = await listBookings().catch(() => []);
  const current = bookings.find((b) => b?.id === id);
  if (!current) return json({ error: "Booking not found." }, { status: 404 });

  if (action === "approve") {
    if (current.mode === "call") {
      const others = bookings.filter((b) => b?.id !== id);
      if (slotIsHeld(others, current.slotId)) {
        return json({ error: "That slot is now held by another request." }, { status: 409 });
      }
    }
    let updated = await mutateBooking(id, (d) => { d.status = "approved"; });
    if (updated?.mode === "call" && updated?.status === "approved") {
      if (calendarConfigured()) {
        const res = await createCalendarEvent(updated);
        updated = (await mutateBooking(id, (d) => {
          if (res.ok) {
            d.calendarStatus = "synced";
            d.calendarEventId = res.eventId || "";
            d.calendarHtmlLink = res.htmlLink || "";
          } else {
            d.calendarStatus = "sync-error";
            d.calendarError = res.error || "unknown";
            if (!d.calendarTemplateUrl) d.calendarTemplateUrl = buildTemplateUrl(d);
          }
        })) || updated;
      } else {
        updated = (await mutateBooking(id, (d) => {
          d.calendarStatus = "template-ready";
          if (!d.calendarTemplateUrl) d.calendarTemplateUrl = buildTemplateUrl(d);
        })) || updated;
      }
    }
    return json({ ok: true, booking: updated });
  }

  // reject
  const hadEvent = current.calendarEventId || "";
  const updated = await mutateBooking(id, (d) => {
    d.status = "rejected";
    if (hadEvent) { d.calendarStatus = "cancelled"; d.calendarEventId = ""; d.calendarHtmlLink = ""; }
  });
  if (hadEvent) await deleteCalendarEvent(hadEvent).catch(() => null);
  return json({ ok: true, booking: updated });
}
