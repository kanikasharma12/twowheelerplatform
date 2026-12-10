/**
 * Platform highlights ("Ride Safe, Ride Happy!") and FAQ accordion backed by MOCK_FAQS.
 */
import { MOCK_FAQS } from "../../data/mockVehicles";

const HIGHLIGHTS = [
  {
    title: "Flexible Hourly & Daily Slabs",
    desc: "Book from 1 hour up to full-day plans (1h to 24h) with lower effective hourly rates.",
    badge: "Tiered Savings",
    accent: "#16a34a",
    badgeBg: "#f0fdf4",
  },
  {
    title: "Sanitized Helmet Included",
    desc: "Every two-wheeler booking includes a clean rider helmet with hub inspection before handover.",
    badge: "Safety First",
    accent: "#15803d",
    badgeBg: "#dcfce7",
  },
  {
    title: "Transparent Deposit & GST",
    desc: "See rental fare, 18% GST, 15-min grace period, and refundable security deposit upfront.",
    badge: "Zero Hidden Fees",
    accent: "#16a34a",
    badgeBg: "#f0fdf4",
  },
];

export default function WhyUsAndFaq() {
  return (
    <section className="home-section">
      <div className="home-container">
        <div className="home-section-header">
          <div>
            <h2 className="home-section-title">Ride Safe, Ride Happy!</h2>
            <p className="home-section-sub">
              Built for fast city commutes, transparent billing, and verified safety.
            </p>
          </div>
        </div>

        <div className="home-highlights-grid">
          {HIGHLIGHTS.map((item) => (
            <div
              key={item.title}
              className="home-highlight-card"
              style={{ borderTop: `3px solid ${item.accent}` }}
            >
              <span
                style={{
                  display: "inline-block",
                  fontSize: "0.73rem",
                  fontWeight: "700",
                  padding: "0.2rem 0.55rem",
                  borderRadius: "999px",
                  backgroundColor: item.badgeBg,
                  color: item.accent,
                  marginBottom: "0.5rem",
                }}
              >
                {item.badge}
              </span>
              <h3 style={{ margin: "0 0 0.4rem", fontSize: "1.03rem", color: "#0f172a" }}>
                {item.title}
              </h3>
              <p style={{ margin: 0, fontSize: "0.89rem", color: "#475569", lineHeight: 1.5 }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="home-faq-wrapper">
          <div className="home-faq-header">
            <h2 className="home-section-title">Frequently Asked Questions</h2>
            <p className="home-section-sub">
              Quick answers on booking durations, KYC checks, and refundable deposits.
            </p>
          </div>

          <div className="home-faq-list">
            {MOCK_FAQS.map((faq) => (
              <details key={faq.q} className="home-faq-item">
                <summary className="home-faq-summary">
                  <span>{faq.q}</span>
                  <span aria-hidden="true" className="home-faq-icon" />
                </summary>
                <p className="home-faq-answer">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
