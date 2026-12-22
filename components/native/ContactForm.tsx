"use client";
// The contact form: the site's own <form data-shipsite-contact>, posted to the
// site's Worker (/api/_site/contact), which stores the message in D1 and
// reports the result in the status line. Every word comes from
// lib/ui-strings.ts; the field markup matches the layout kit's .ss-field.
import { useState } from "react";
import type { FormEvent } from "react";
import type { UiStrings } from "../../lib/ui-strings";

export default function ContactForm({ strings: t }: { strings: UiStrings }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setStatus(t.contactSending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-requested-with": "fetch" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
          path: window.location.pathname,
        }),
      });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (response.ok && body?.ok) setStatus(t.contactSent);
      else if (response.status === 429) setStatus(t.contactRateLimited);
      else if (response.status === 400) setStatus(body?.error === "invalid_email" ? t.contactInvalidEmail : t.contactMissingFields);
      else setStatus(t.contactError);
    } catch {
      setStatus(t.contactError);
    }
    setBusy(false);
  }

  return (
    <form className="ss-contact" data-shipsite-contact onSubmit={submit}>
      <div className="ss-field">
        <label htmlFor="contact-name">{t.contactNameLabel}</label>
        <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={200} />
      </div>
      <div className="ss-field">
        <label htmlFor="contact-email">{t.contactEmailLabel}</label>
        <input id="contact-email" name="email" type="email" required autoComplete="email" maxLength={320} />
      </div>
      <div className="ss-field">
        <label htmlFor="contact-message">{t.contactMessageLabel}</label>
        <textarea id="contact-message" name="message" rows={6} required maxLength={10000} />
      </div>
      <button type="submit" className="ss-primary" disabled={busy}>
        {busy ? t.contactSending : t.contactSend}
      </button>
      <p data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
