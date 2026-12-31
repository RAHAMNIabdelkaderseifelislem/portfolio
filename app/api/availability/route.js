import { NextResponse } from "next/server";
import { getPublicContent } from "../../../lib/content";
import { listBookings, slotApplies, slotEndTime, slotIsHeld, slotIsPast } from "../../../lib/bookings";

export const dynamic = "force-dynamic";

const json = (data, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

/**
 * Public availability for the contact-page call picker.
 * Returns future, visible open slots (admin-managed in Admin -> Site Content
 * -> Open dates), marking any slot already held by a live call request.
 * Optional `?service=<inquiry-key>` restricts to slots open for that service.
 */
export async function GET(req) {
  try {
    const service = new URL(req.url).searchParams.get("service") || "";
    const content = await getPublicContent();
    const bookings = await listBookings().catch(() => []);
    const now = new Date();
    const slots = (content.availabilitySlots || [])
      .filter((s) => s?.date && s?.time)
      .filter((s) => !slotIsPast(s, now))
      .filter((s) => !service || slotApplies(s, service))
      .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
      .map((s) => ({
        id: s.id,
        date: s.date,
        time: s.time,
        endTime: slotEndTime(s),
        durationMinutes: s.durationMinutes || 60,
        timezone: s.timezone || "Africa/Algiers",
        services: Array.isArray(s.services) ? s.services : [],
        note: s.note || "",
        available: !slotIsHeld(bookings, s.id),
      }));
    return json({ slots, generatedAt: now.toISOString() });
  } catch {
    return json({ slots: [], error: "availability-unavailable" }, 200);
  }
}
