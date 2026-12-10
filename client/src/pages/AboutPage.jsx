/**
 * Dedicated About MotoRide page (/about) in the white + green (#16A34A) theme
 * with a clean two-column layout, rider-first highlights, router CTAs, and two-wheeler photo.
 */
import { Link } from "react-router-dom";
import { handleVehicleImageError } from "../utils/imageFallback";

const ABOUT_BIKE_PHOTO =
  "https://images.unsplash.com/photo-1558980664-10e7170b5df9?auto=format&fit=crop&w=1000&q=80";

const ABOUT_HIGHLIGHTS = [
  {
    title: "Eco-Friendly Fleet",
    detail: "Fuel-efficient scooters, commuter bikes, and zero-emission electric two-wheelers.",
  },
  {
    title: "Rider-First Trust",
    detail: "Regularly serviced rides with transparent pricing and zero hidden charges.",
  },
  {
    title: "24/7 Support & Safety",
    detail: "Sanitized ISI-certified helmet included plus round-the-clock roadside assistance.",
  },
];

export default function AboutPage() {
  return (
    <section className="mr-page-section">
      <div className="mr-about-grid">
        <div>
          <span className="mr-page-pill">Our Story</span>
          <h1 className="mr-page-title">About MotoRide</h1>
          <p className="mr-about-subtitle">
            Smarter, greener, and more reliable two-wheeler mobility for every ride.
          </p>

          <p className="mr-about-copy">
            MotoRide makes renting bikes, city scooters, and electric two-wheelers effortless for daily office commutes, campus runs, and weekend highway trips. Every two-wheeler is inspected by certified technicians across local pickup hubs and comes with transparent hourly, daily, and weekly rates.
          </p>

          <ul className="mr-about-features">
            {ABOUT_HIGHLIGHTS.map((item) => (
              <li key={item.title} className="mr-about-feature-item">
                <span className="mr-about-check" aria-hidden="true">✓</span>
                <div>
                  <span className="mr-about-feature-title">{item.title}</span>
                  <span className="mr-about-feature-desc">{item.detail}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="mr-about-actions">
            <Link to="/vehicles" className="mr-about-btn-primary">
              Explore Bikes →
            </Link>
            <Link to="/pricing" className="mr-about-btn-secondary">
              View Pricing
            </Link>
          </div>
        </div>

        <div className="mr-about-media">
          <img
            src={ABOUT_BIKE_PHOTO}
            alt="MotoRide two-wheeler motorcycle parked for city and weekend riding"
            onError={(e) => handleVehicleImageError(e, "Commuter Bike", "About MotoRide")}
            className="mr-about-photo"
          />
        </div>
      </div>
    </section>
  );
}
