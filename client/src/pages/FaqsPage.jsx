/**
 * Dedicated FAQs page (/faqs) with two-column layout:
 * expandable + / - accordion on the left and clean two-wheeler/helmet support panel on the right.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { handleVehicleImageError } from "../utils/imageFallback";

const FAQ_SUPPORT_IMAGE =
  "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80";

const FAQ_ITEMS = [
  {
    q: "How to rent a bike?",
    a: "Choose your preferred pickup hub, select your pick-up date and rental duration, pick any available scooter, bike, or electric two-wheeler, complete one-time KYC, and confirm your booking in seconds.",
  },
  {
    q: "What documents are required?",
    a: "A valid Indian Driving Licence and one-time KYC verification in Account & KYC are required before unlocking and starting your two-wheeler ride.",
  },
  {
    q: "Can I cancel my booking?",
    a: "Yes! Confirmed bookings can be cancelled anytime before pickup with an instant refund preview and automatic release of your refundable security deposit.",
  },
  {
    q: "Is helmet included?",
    a: "Yes, every bike, scooter, and electric two-wheeler rental includes a complimentary sanitized ISI-certified helmet inspected at pickup.",
  },
  {
    q: "What if the bike is damaged?",
    a: "Minor wear and tear is covered. Any major damage noted during the post-ride hub checklist is settled transparently from the refundable security deposit.",
  },
];

export default function FaqsPage() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleItem = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <section className="mr-faqs-page">
      <div className="mr-page-header" style={{ marginBottom: "1.75rem" }}>
        <span className="mr-page-pill">Help Center</span>
        <h1 className="mr-page-title">Frequently Asked Questions</h1>
        <p className="mr-page-subtitle">
          Quick answers about two-wheeler rentals, KYC documents, free helmets, cancellations, and roadside assistance.
        </p>
      </div>

      <div className="mr-faqs-grid">
        <div className="mr-faqs-list">
          {FAQ_ITEMS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={faq.q} className={`mr-faq-item${isOpen ? " is-open" : ""}`}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleItem(idx)}
                  className="mr-faq-trigger"
                >
                  <span>{faq.q}</span>
                  <span className="mr-faq-icon" aria-hidden="true">
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && <p className="mr-faq-answer">{faq.a}</p>}
              </div>
            );
          })}
        </div>

        <aside className="mr-faqs-support-card">
          <img
            src={FAQ_SUPPORT_IMAGE}
            alt="MotoRide two-wheeler fleet ready for pickup"
            onError={(e) => handleVehicleImageError(e, "Scooter", "MotoRide Support")}
            className="mr-faqs-photo"
          />

          <div className="mr-faqs-support-badges">
            <span className="mr-faqs-support-chip">Free ISI Helmet</span>
            <span className="mr-faqs-support-chip">24/7 Rider Support</span>
            <span className="mr-faqs-support-chip">15-Min Grace Period</span>
          </div>

          <div>
            <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.15rem", fontWeight: "800", color: "#0f172a" }}>
              Still have questions?
            </h2>
            <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.55, color: "#475569" }}>
              Need help picking a city scooter, commuter bike, or electric two-wheeler? Reach our support desk anytime at{" "}
              <strong style={{ color: "#15803d" }}>+91 98765 43210</strong>.
            </p>
          </div>

          <Link to="/contact" className="mr-faqs-cta">
            Contact Support →
          </Link>
        </aside>
      </div>
    </section>
  );
}
