"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fillTemplate } from "../lib/format";
import { zonedTimeToUtc } from "../lib/calendar";

/**
 * Contact enquiry + call booking form.
 *
 * The visitor picks a service (admin-managed inquiry types) and how I
 * should reply: by email (they leave their address; I reply within a
 * week) or by booking a call at one of the admin-published open dates.
 * Submissions go to POST /api/bookings (validated server-side against the
 * content document, slot-held immediately) and are mirrored to the
 * Netlify "contact" form so the usual email notification still fires.
 * Without JavaScript the form falls back to a plain Netlify POST.
 */

function formatSlot(slot, bookedSuffix) {
  try {
    const instant = zonedTimeToUtc(slot.date, slot.time, slot.timezone || "Africa/Algiers");
    const label = new Intl.DateTimeFormat("en-GB", {
      weekday: "short", day: "numeric", month: "short",
      hour: "2-digit", minute: "2-digit", timeZone: slot.timezone || "Africa/Algiers",
    }).format(instant);
    return slot.available ? label : `${label} (${bookedSuffix})`;
  } catch {
    return `${slot.date} ${slot.time}`;
  }
}

export default function BookingForm({ copy = {}, inquiryTypes = [], initialServiceKey = "", bookingUrl = "", bookingLabel = "Book a call" }) {
  const [mode, setMode] = useState("email");
  const [serviceKey, setServiceKey] = useState(initialServiceKey || "");
  const [slotId, setSlotId] = useState("");
  const [slots, setSlots] = useState([]);
  const [slotsState, setSlotsState] = useState("idle"); // idle | loading | ready | error
  const [phase, setPhase] = useState("form"); // form | sending | success | error
  const [errorText, setErrorText] = useState("");
  const [successText, setSuccessText] = useState("");

  const bookedSuffix = copy.slotBookedSuffix || "booked";
  const serviceLabel = useMemo(
    () => inquiryTypes.find((t) => t.key === serviceKey)?.label || "",
    [inquiryTypes, serviceKey],
  );
  const selectedSlot = useMemo(() => slots.find((s) => s.id === slotId) || null, [slots, slotId]);

  const loadSlots = useCallback(async (service, signal) => {
    setSlotsState("loading");
    try {
      const qs = service ? `?service=${encodeURIComponent(service)}` : "";
      const res = await fetch(`/api/availability${qs}`, { signal });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setSlots(Array.isArray(data?.slots) ? data.slots : []);
      setSlotsState("ready");
    } catch (e) {
      if (e?.name !== "AbortError") { setSlots([]); setSlotsState("error"); }
    }
  }, []);

  useEffect(() => {
    if (mode !== "call") return undefined;
    const ctrl = new AbortController();
    loadSlots(serviceKey, ctrl.signal);
    return () => ctrl.abort();
  }, [mode, serviceKey, loadSlots]);

  useEffect(() => {
    // Drop a stale selection when the service (hence the slot list) changes.
    if (selectedSlot && slotsState === "ready" && !slots.some((s) => s.id === selectedSlot.id)) setSlotId("");
  }, [slots, slotsState, selectedSlot]);

  async function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get("name") || "").trim(),
      email: String(fd.get("email") || "").trim(),
      organisation: String(fd.get("organisation") || "").trim(),
      serviceKey,
      mode,
      slotId: mode === "call" ? slotId : "",
      message: String(fd.get("message") || "").trim(),
      website: String(fd.get("website") || ""),
    };
    setPhase("sending");
    setErrorText("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409) {
          setErrorText(copy.slotUnavailableText || copy.bookingErrorText || "That date was just taken — please pick another slot.");
          if (mode === "call") loadSlots(serviceKey);
        } else {
          setErrorText(data?.error || copy.bookingErrorText || "Sorry, that request could not be sent.");
        }
        setPhase("error");
        return;
      }
      // Mirror to the Netlify Forms inbox (best effort; booking record is
      // the system of record in the admin panel).
      try {
        const mirror = new URLSearchParams({
          "form-name": "contact",
          name: payload.name,
          email: payload.email,
          organisation: payload.organisation,
          inquiryType: serviceLabel,
          mode: payload.mode,
          slot: mode === "call" && selectedSlot ? formatSlot(selectedSlot, bookedSuffix) : "",
          message: payload.message,
          ref: data?.ref || "",
        });
        await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: mirror.toString() });
      } catch { /* offline/local: ignore */ }

      const slotLabel = selectedSlot ? formatSlot(selectedSlot, bookedSuffix) : "";
      setSuccessText(fillTemplate(
        mode === "call"
          ? copy.bookingSuccessCallText || "Thank you — your call request is received and pending approval."
          : copy.bookingSuccessEmailText || copy.successMessage || "Thank you — your enquiry was sent.",
        { slot: slotLabel, ref: data?.ref || "", service: serviceLabel },
      ));
      setPhase("success");
    } catch {
      setErrorText(copy.bookingErrorText || "Sorry, that request could not be sent. Please try again or email directly.");
      setPhase("error");
    }
  }

  if (phase === "success") {
    return (
      <div className="form-note" role="status" style={{ marginTop: 20 }}>
        <p className="annotation" style={{ margin: "0 0 6px" }}>{copy.bookingSuccessTitle || "Request received"}</p>
        <p style={{ margin: 0 }}>{successText}</p>
      </div>
    );
  }

  return (
    <form
      className="inquiry-form"
      name="contact"
      method="POST"
      data-netlify="true"
      data-netlify-honeypot="bot-field"
      action="/contact?sent=1#inquiry"
      onSubmit={onSubmit}
    >
      <input type="hidden" name="form-name" value="contact" />
      <p hidden>
        <label>{copy.honeypotLabel || "Don’t fill this out:"} <input name="website" tabIndex={-1} autoComplete="off" /></label>
        <input name="bot-field" tabIndex={-1} autoComplete="off" />
      </p>
      <div className="form-row">
        <label>
          {copy.nameLabel || "Your name"} *
          <input name="name" required autoComplete="name" placeholder={copy.namePlaceholder || ""} />
        </label>
        <label>
          {copy.emailLabel || "Email"} *
          <input type="email" name="email" required autoComplete="email" placeholder={copy.emailPlaceholder || ""} />
        </label>
      </div>
      <div className="form-row">
        <label>
          {copy.organisationLabel || "Organisation / role"}
          <input name="organisation" autoComplete="organization" placeholder={copy.organisationPlaceholder || ""} />
        </label>
        <label>
          {copy.inquiryTypeLabel || "Inquiry type"} *
          <select
            name="inquiryType"
            required
            value={serviceKey}
            onChange={(e) => { setServiceKey(e.target.value); setSlotId(""); }}
          >
            <option value="" disabled>{copy.selectPlaceholder || "Select the closest match"}</option>
            {inquiryTypes.map((t) => (
              <option key={t.id || t.key} value={t.key}>{t.label}</option>
            ))}
          </select>
        </label>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ font: "500 12px var(--mono)", letterSpacing: ".08em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>
          {copy.modeLabel || "How should I reply?"}
        </legend>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "baseline", textTransform: "none", letterSpacing: 0 }}>
            <input
              type="radio"
              name="mode"
              value="email"
              checked={mode === "email"}
              onChange={() => setMode("email")}
              style={{ width: "auto" }}
            />
            {copy.modeEmailLabel || "Reply by email"}
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "baseline", textTransform: "none", letterSpacing: 0 }}>
            <input
              type="radio"
              name="mode"
              value="call"
              checked={mode === "call"}
              onChange={() => setMode("call")}
              style={{ width: "auto" }}
            />
            {copy.modeCallLabel || "Book a call"}
          </label>
        </div>
        <p className="meta" style={{ marginTop: 8 }}>
          {mode === "call" ? copy.modeCallNote || "" : copy.modeEmailNote || ""}
        </p>
      </fieldset>

      {mode === "call" && (
        <label>
          {copy.slotLabel || "Open date & time"} *
          <select
            name="slotId"
            required
            value={slotId}
            onChange={(e) => setSlotId(e.target.value)}
            disabled={slotsState === "loading"}
          >
            <option value="" disabled>
              {slotsState === "loading" ? "…" : copy.slotPlaceholder || "Select a date"}
            </option>
            {slots.map((s) => (
              <option key={s.id} value={s.id} disabled={!s.available}>
                {formatSlot(s, bookedSuffix)}{s.note ? ` — ${s.note}` : ""}
              </option>
            ))}
          </select>
          {slotsState === "ready" && slots.length === 0 && (
            <span className="meta" style={{ marginTop: 6 }}>{copy.slotEmptyText || "No open dates right now."}</span>
          )}
        </label>
      )}

      <label>
        {copy.messageLabel || "Message"} *
        <textarea name="message" required rows={6} placeholder={copy.messagePlaceholder || ""}></textarea>
      </label>

      {phase === "error" && errorText && (
        <p className="form-note" role="alert" style={{ margin: 0 }}>{errorText}</p>
      )}

      <div className="hero-actions" style={{ marginTop: 0 }}>
        <button className="btn primary" type="submit" disabled={phase === "sending"}>
          {phase === "sending"
            ? copy.sendingLabel || "Sending…"
            : mode === "call"
              ? copy.submitCallLabel || copy.submitLabel || "Request this slot"
              : copy.submitLabel || "Send enquiry"}
        </button>
        {bookingUrl ? (
          <a className="btn quiet" href={bookingUrl} target="_blank" rel="noopener noreferrer">{bookingLabel} ↗</a>
        ) : null}
      </div>
      <p className="meta">{copy.formFootnote || ""}</p>
    </form>
  );
}
