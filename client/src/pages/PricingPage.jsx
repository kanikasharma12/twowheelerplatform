/**
 * Dedicated Pricing Plans page (/pricing) with 3 side-by-side plan cards
 * (Daily, Weekly Popular, Monthly) and hourly slab reference in white + #16A34A theme.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { STANDARD_DAILY_KM_LIMIT, STANDARD_DAILY_RATE, STANDARD_PRICING_TIERS } from "../utils/pricing";

const PRICING_PLANS = [
  {
    name: "Daily Plan",
    subtitle: "Scooters & commuters from ₹499/day; sports & touring up to ₹1,299/day",
    priceLabel: "Starting from",
    price: `₹${STANDARD_DAILY_RATE.toLocaleString("en-IN")}`,
    unit: "/day",
    popular: false,
    hoursPreset: 24,
    features: [
      "Covers Scooters & Commuter Bikes at ₹499/day",
      "Premium / Touring Bikes ₹699–₹1,299/day",
      `1 Free Helmet & ${STANDARD_DAILY_KM_LIMIT} km/day Limit`,
    ],
  },
  {
    name: "Weekly Plan",
    subtitle: "Starting estimate for regular riders",
    price: "From ₹1,899",
    unit: "/week",
    popular: true,
    hoursPreset: 168,
    features: ["Free Helmet", "24/7 Priority Support", "Final rate varies by vehicle model"],
  },
  {
    name: "Monthly Plan",
    subtitle: "Starting estimate for long-term explorers",
    price: "From ₹3,499",
    unit: "/month",
    popular: false,
    hoursPreset: 720,
    features: ["Free Helmet", "24/7 Priority Support", "Final rate varies by vehicle model"],
  },
];

export default function PricingPage() {
  const navigate = useNavigate();
  const booking = useBooking() || {};
  const [selectedPlan, setSelectedPlan] = useState("");

  const handleChoosePlan = (hoursPreset, planName) => {
    setSelectedPlan(planName);
    booking.setDurationHours?.(hoursPreset);
    window.scrollTo({ top: 0, behavior: "smooth" });
    navigate("/vehicles", { state: { selectedPlan: planName, durationHours: hoursPreset } });
  };

  return (
    <section className="mr-page-section">
      <div className="mr-page-header is-centered">
        <span className="mr-page-pill">Transparent Two-Wheeler Rates</span>
        <h1 className="mr-page-title">Flexible Pricing Plans</h1>
        <p className="mr-page-subtitle">
          Choose a plan that fits your riding needs — reliable scooters, commuter bikes, and electric rides with zero hidden fees.
        </p>
      </div>

      {/* 3 Plan Cards */}
      <div className="mr-pricing-grid">
        {PRICING_PLANS.map((plan) => (
          <article
            key={plan.name}
            className={`mr-pricing-card${plan.popular ? " is-popular" : ""}`}
          >
            {plan.popular && <span className="mr-pricing-badge">Popular</span>}

            <h2 className="mr-pricing-name">{plan.name}</h2>
            <p className="mr-pricing-desc">{plan.subtitle}</p>

            {plan.priceLabel && (
              <span
                style={{
                  display: "block",
                  fontSize: "0.72rem",
                  fontWeight: "700",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  color: "#15803d",
                  marginBottom: "0.15rem",
                }}
              >
                {plan.priceLabel}
              </span>
            )}
            <div className="mr-pricing-price-row">
              <strong className="mr-pricing-amount">{plan.price}</strong>
              <span className="mr-pricing-unit">{plan.unit}</span>
            </div>

            <ul className="mr-pricing-features">
              {plan.features.map((feat) => (
                <li key={feat} className="mr-pricing-feature">
                  <span className="mr-pricing-check" aria-hidden="true">✓</span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => handleChoosePlan(plan.hoursPreset, plan.name)}
              className="mr-pricing-btn"
            >
              {selectedPlan === plan.name ? "Selected — Opening Bikes..." : "Choose Plan"}
            </button>
          </article>
        ))}
      </div>

      {/* Hourly Slabs Reference */}
      <div className="mr-pricing-slabs-box">
        <h2 className="mr-pricing-slabs-title">Hourly Rental Slabs (Starting ₹49/hr)</h2>
        <p className="mr-pricing-slabs-sub">
          Need a scooter or bike for a few hours? Pick a standard hourly slab below (starting from ₹{STANDARD_DAILY_RATE}/day for scooters &amp; commuters; sports &amp; touring bikes up to ₹1,299/day).
        </p>

        <div className="mr-pricing-slabs-grid">
          {STANDARD_PRICING_TIERS.map((slab) => (
            <button
              key={slab.hours}
              type="button"
              onClick={() => handleChoosePlan(slab.hours, `${slab.hours}-Hour Pass`)}
              className="mr-pricing-slab-card"
            >
              <span style={{ fontSize: "0.78rem", fontWeight: "600", color: "#64748b" }}>
                {slab.hours} {slab.hours === 1 ? "Hour" : "Hours"}
              </span>
              <strong style={{ fontSize: "1.08rem", fontWeight: "800", color: "#16A34A" }}>
                ₹{slab.price}
              </strong>
              <span style={{ fontSize: "0.74rem", color: "#475569" }}>₹{slab.perHour}/hr</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
