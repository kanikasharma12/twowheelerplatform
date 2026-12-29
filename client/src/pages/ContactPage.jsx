/**
 * Dedicated Contact Us page (/contact) with MotoRide two-column layout:
 * 4 contact info cards on the left, Inquiry form on the right, and bottom "Find Us Here" map card.
 */
import { useState } from "react";
import { API_ROOT } from "../utils/apiBase";

const CONTACT_ITEMS = [
  {
    title: "Our Hub Office",
    value: "SCO 123, Green Park, Mohali",
    sub: "Central Mobility Office • Serving Chandigarh & Tricity Hubs",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    ),
  },
  {
    title: "Phone",
    value: "+91 98765 43210 • 24/7 Helpline",
    sub: "Instant assistance for active rides, pickups & roadside support",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      </svg>
    ),
  },
  {
    title: "Email",
    value: "hello@motoride.in",
    sub: "Fast email support for bookings, KYC & corporate fleet queries",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
  },
  {
    title: "Working Hours",
    value: "Mon – Sun, 6:00 AM – 11:00 PM",
    sub: "All pickup hubs open daily • 24/7 emergency breakdown support",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
];

const INQUIRY_TYPES = ["Rentals", "KYC", "Bookings", "Fleet", "Support"];

export default function ContactPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    inquiryType: "Rentals",
    message: "",
  });
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!form.name.trim() || !form.email.trim() || !form.email.includes("@") || !form.message.trim()) {
      setStatusMsg({
        type: "error",
        text: "Please enter your name, a valid email address, and your message.",
      });
      return;
    }

    setIsSubmitting(true);
    setStatusMsg({ type: "", text: "" });
    try {
      const response = await fetch(`${API_ROOT}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          inquiryType: form.inquiryType,
          message: form.message.trim(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Failed to send message (HTTP ${response.status}).`);
      }
      setStatusMsg({
        type: "success",
        text:
          data?.message ||
          "Thank you! Your message has been sent — our MotoRide support team will reply shortly.",
      });
      setForm({ name: "", email: "", phone: "", inquiryType: "Rentals", message: "" });
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not send message right now.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mr-contact-page">
      <div className="mr-contact-grid">
        {/* Left Column: Contact Information */}
        <div className="mr-contact-left">
          <div className="mr-page-header" style={{ marginBottom: "1.4rem" }}>
            <span className="mr-contact-eyebrow">CONTACT INFORMATION</span>
            <h1 className="mr-page-title">Get in Touch</h1>
            <p className="mr-page-subtitle">
              We&apos;d love to hear from you! Reach out for bike &amp; scooter bookings, KYC verification help, or corporate fleet requests.
            </p>
          </div>

          <div className="mr-contact-cards">
            {CONTACT_ITEMS.map((item) => (
              <div key={item.title} className="mr-contact-info-card">
                <span className="mr-contact-icon-box" aria-hidden="true">
                  {item.icon}
                </span>
                <div>
                  <span style={{ display: "block", fontSize: "0.75rem", fontWeight: "700", color: "#16a34a", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    {item.title}
                  </span>
                  <strong style={{ display: "block", fontSize: "0.96rem", color: "#0f172a", marginTop: "0.1rem" }}>
                    {item.value}
                  </strong>
                  <span style={{ display: "block", fontSize: "0.82rem", color: "#64748b", marginTop: "0.12rem" }}>
                    {item.sub}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Send Us a Message Form Card */}
        <form onSubmit={handleSubmit} className="mr-contact-form-card" noValidate>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: "800", color: "#0f172a" }}>
              Send Us a Message
            </h2>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.84rem", color: "#64748b" }}>
              Fill out the form below and our operations team will get back to you promptly.
            </p>
          </div>

          <div className="mr-contact-form-row">
            <label className="mr-contact-label">
              Your Name *
              <input
                type="text"
                placeholder="John Doe"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="mr-contact-input"
              />
            </label>

            <label className="mr-contact-label">
              Your Email *
              <input
                type="email"
                placeholder="john@example.com"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className="mr-contact-input"
              />
            </label>
          </div>

          <div className="mr-contact-form-row">
            <label className="mr-contact-label">
              Phone Number
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="mr-contact-input"
              />
            </label>

            <label className="mr-contact-label">
              Inquiry Type
              <select
                value={form.inquiryType}
                onChange={(e) => setForm((p) => ({ ...p, inquiryType: e.target.value }))}
                className="mr-contact-input"
              >
                {INQUIRY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="mr-contact-label mr-contact-label--grow">
            Your Message *
            <textarea
              rows="4"
              placeholder="How can we help with your bike or scooter rental?"
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              className="mr-contact-textarea"
            />
          </label>

          <button type="submit" className="mr-contact-submit" disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send Message"}
          </button>

          {statusMsg.text && (
            <p className={`mr-contact-status${statusMsg.type === "error" ? " is-error" : ""}`}>
              {statusMsg.text}
            </p>
          )}
        </form>
      </div>

      {/* Bottom "Find Us Here" Map Card */}
      <div className="mr-contact-map-card">
        <div className="mr-contact-map-info">
          <span className="mr-contact-eyebrow" style={{ marginBottom: 0 }}>
            OUR LOCATION
          </span>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: "800", color: "#0f172a" }}>
            Find Us Here
          </h2>
          <p style={{ margin: 0, fontSize: "0.88rem", color: "#475569", lineHeight: 1.55 }}>
            Visit our Central Mobility Office at <strong>SCO 123, Green Park, Mohali</strong> for walk-in fleet inquiries, corporate partnerships, or hub support across Chandigarh &amp; Tricity.
          </p>
          <a
            href="https://www.google.com/maps/search/?api=1&query=SCO+123,+Green+Park,+Mohali"
            target="_blank"
            rel="noopener noreferrer"
            className="mr-contact-map-btn"
          >
            Get Directions ↗
          </a>
        </div>

        <div className="mr-contact-map-frame-wrap">
          <iframe
            title="MotoRide Central Mobility Office — SCO 123, Green Park, Mohali"
            src="https://www.google.com/maps?q=SCO+123,+Green+Park,+Mohali&output=embed"
            width="100%"
            height="100%"
            style={{ border: 0, display: "block", minHeight: "320px" }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </section>
  );
}
