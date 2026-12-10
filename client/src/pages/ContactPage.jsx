/**
 * Dedicated Contact Us page (/contact) with two-column layout:
 * contact info + hub badges on the left and validated Get in Touch form on the right.
 */
import { useState } from "react";

const CONTACT_ITEMS = [
  {
    icon: "☎",
    title: "+91 98765 43210",
    sub: "Mon – Sun, 9 AM – 9 PM • 24/7 Roadside Helpline",
  },
  {
    icon: "@",
    title: "hello@motoride.in",
    sub: "Fast email support for bookings, KYC & fleet queries",
  },
  {
    icon: "⌖",
    title: "SCO 123, Green Park, Mohali",
    sub: "Central Mobility Office • Serving Chandigarh & Tricity Hubs",
  },
];

const HUB_AND_SOCIAL_BADGES = [
  "Sector 17 Hub",
  "Elante Mall",
  "IT Park",
  "Railway Station",
  "IG",
  "FB",
  "YT",
  "IN",
];

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.email.includes("@") || !form.message.trim()) {
      setStatusMsg({
        type: "error",
        text: "Please enter your name, a valid email address, and your message.",
      });
      return;
    }
    setStatusMsg({
      type: "success",
      text: "Thank you! Your message has been sent — our MotoRide support team will reply shortly.",
    });
    setForm({ name: "", email: "", message: "" });
  };

  return (
    <section className="mr-contact-page">
      <div className="mr-contact-grid">
        <div className="mr-contact-left">
          <div className="mr-page-header" style={{ marginBottom: "1.4rem" }}>
            <span className="mr-page-pill">Contact Us</span>
            <h1 className="mr-page-title">Get in Touch</h1>
            <p className="mr-page-subtitle">
              We&apos;d love to hear from you! Reach out for bike &amp; scooter bookings, hub assistance, or corporate fleet requests.
            </p>
          </div>

          <div className="mr-contact-cards">
            {CONTACT_ITEMS.map((item) => (
              <div key={item.title} className="mr-contact-info-card">
                <span className="mr-contact-icon-box" aria-hidden="true">
                  {item.icon}
                </span>
                <div>
                  <strong style={{ display: "block", fontSize: "0.96rem", color: "#0f172a" }}>
                    {item.title}
                  </strong>
                  <span style={{ fontSize: "0.82rem", color: "#64748b" }}>{item.sub}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mr-contact-badges-wrap">
            {HUB_AND_SOCIAL_BADGES.map((badge) => (
              <span key={badge} className="mr-contact-hub-badge">
                {badge}
              </span>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mr-contact-form-card" noValidate>
          <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: "800", color: "#0f172a" }}>
            Send Us a Message
          </h2>

          <label className="mr-contact-label">
            Your Name
            <input
              type="text"
              placeholder="John Doe"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="mr-contact-input"
            />
          </label>

          <label className="mr-contact-label">
            Your Email
            <input
              type="email"
              placeholder="john@example.com"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="mr-contact-input"
            />
          </label>

          <label className="mr-contact-label">
            Your Message
            <textarea
              rows="4"
              placeholder="How can we help with your bike or scooter rental?"
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              className="mr-contact-textarea"
            />
          </label>

          <button type="submit" className="mr-contact-submit">
            Send Message
          </button>

          {statusMsg.text && (
            <p className={`mr-contact-status${statusMsg.type === "error" ? " is-error" : ""}`}>
              {statusMsg.text}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
