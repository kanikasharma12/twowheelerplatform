/**
 * Homepage Sections 3–6A:
 * 3. Explore Top Tour Destinations (left intro + 3 scenic cards)
 * 4. Your Trusted Bike Rental Partner (4 benefit cards + green-tinted rider silhouette)
 * 5. Rent in 3 Simple Steps + Side CTA Card ("Ready for Your Next Ride?")
 * 6A. Trusted by Thousands of Riders (3 review cards + carousel controls)
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useBooking } from "../../context/BookingContext";
import { handleVehicleImageError } from "../../utils/imageFallback";
import partnerRiderImg from "../../assets/hero-rider.jpg";

const TOUR_DESTINATIONS = [
  {
    title: "Manali Trip",
    durationPrice: "3 Days • ₹2,999",
    categoryKey: "Cruiser",
    image:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Spiti Valley Tour",
    durationPrice: "5 Days • ₹5,999",
    categoryKey: "Touring",
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Leh Ladakh Ride",
    durationPrice: "7 Days • ₹8,999",
    categoryKey: "Touring",
    image:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Ladakh_motorcycling.jpg?width=1100",
  },
];

const PARTNER_BENEFITS = [
  {
    title: "Well-Maintained Fleet",
    description: "Regularly serviced bikes for a smooth ride.",
    icon: (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19 13a3 3 0 0 0-2.6 1.5H13l-1.4-4.2A2 2 0 0 0 9.7 9H7v2h2.7l1.1 3.5H7.6A3 3 0 1 0 9 17.5h6.1A3 3 0 1 0 19 13ZM6 17a1.25 1.25 0 1 1 0-2.5A1.25 1.25 0 0 1 6 17Zm13 0a1.25 1.25 0 1 1 0-2.5A1.25 1.25 0 0 1 19 17ZM14.5 6h3v1.8h-3z" />
      </svg>
    ),
  },
  {
    title: "Affordable Pricing",
    description: "Clear daily rates with no hidden charges.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2 4 5.5v6.2c0 5.1 3.4 9.7 8 11.3 4.6-1.6 8-6.2 8-11.3V5.5L12 2Zm-1.1 13.4-3.1-3.1 1.4-1.4 1.7 1.7 4-4 1.4 1.4-5.4 5.4Z" />
      </svg>
    ),
  },
  {
    title: "24/7 Support",
    description: "We're always here when you need road help.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 17v-5a8 8 0 0 1 16 0v5" />
        <rect x="2" y="13" width="4" height="6" rx="2" fill="currentColor" />
        <rect x="18" y="13" width="4" height="6" rx="2" fill="currentColor" />
        <path d="M18 19a3 3 0 0 1-3 3h-2" />
      </svg>
    ),
  },
  {
    title: "Multiple Locations",
    description: "Pick up from city hubs and start your ride.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z" />
      </svg>
    ),
  },
];

const SIMPLE_STEPS = [
  {
    num: "1",
    title: "Book Online",
    description: "Choose your bike & select dates.",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    num: "2",
    title: "Make Payment",
    description: "Secure & easy payment options.",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    ),
  },
  {
    num: "3",
    title: "Pick & Ride",
    description: "Collect your bike and hit the road!",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="5.5" cy="17.5" r="3.5" />
        <circle cx="18.5" cy="17.5" r="3.5" />
        <path d="M9 17.5h6l2-7.5h3" />
        <path d="M12 10h4" />
      </svg>
    ),
  },
];

const REVIEW_PAGES = [
  [
    {
      name: "Rahul Sharma",
      initials: "RS",
      avatar:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80",
      quote:
        "Great service! The Classic 350 was in top condition and pickup at the hub took barely five minutes.",
    },
    {
      name: "Priya Mehta",
      initials: "PM",
      avatar:
        "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80",
      quote:
        "Smooth ride for our weekend hill trip! The brakes, tyres, and complimentary helmet were spotless.",
    },
    {
      name: "Aman Verma",
      initials: "AV",
      avatar:
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80",
      quote:
        "Clear daily pricing and quick support on WhatsApp made my three-day work trip effortless.",
    },
  ],
  [
    {
      name: "Neha Kapoor",
      initials: "NK",
      avatar:
        "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=160&q=80",
      quote:
        "Picked up an Activa 6G near Sector 17 for daily errands. Super lightweight and zero hidden charges.",
    },
    {
      name: "Rohan Gill",
      initials: "RG",
      avatar:
        "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=160&q=80",
      quote:
        "Rented the Duke 390 for a weekend highway ride. Crisp throttle response and easy return checklist.",
    },
    {
      name: "Simran Kaur",
      initials: "SK",
      avatar:
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=80",
      quote:
        "Digital KYC worked in under two minutes and the electric scooter ran quietly across all my stops.",
    },
  ],
];

function RiderAvatar({ src, name, initials }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed || !src) {
    return (
      <span className="mr-avatar-fallback" aria-hidden="true">
        {initials}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className="mr-avatar-img"
      onError={() => setImgFailed(true)}
    />
  );
}

export default function HomeExtraSections() {
  const navigate = useNavigate();
  const booking = useBooking() || {};
  const [reviewPage, setReviewPage] = useState(0);

  const visibleReviews = REVIEW_PAGES[reviewPage] || REVIEW_PAGES[0];

  const handleTourSelect = (categoryKey) => {
    booking.setSelectedCategory?.(categoryKey);
    navigate("/vehicles", { state: { category: categoryKey } });
  };

  const handlePrevReviews = () => {
    setReviewPage((prev) => (prev === 0 ? REVIEW_PAGES.length - 1 : prev - 1));
  };

  const handleNextReviews = () => {
    setReviewPage((prev) => (prev + 1) % REVIEW_PAGES.length);
  };

  return (
    <>
      {/* 3. EXPLORE TOP TOUR DESTINATIONS */}
      <section className="mr-section mr-section-white mr-tours-section">
        <div className="mr-container mr-tours-layout">
          <div className="mr-tours-intro">
            <span className="mr-muted-eyebrow">Popular Tour Packages</span>
            <h2 className="mr-dark-heading">Explore Top Tour Destinations</h2>
            <p className="mr-sec-sub">
              Plan your next mountain trip with our handpicked two-wheeler routes.
            </p>
            <button
              type="button"
              onClick={() => handleTourSelect("Touring")}
              className="mr-green-cta-btn"
            >
              Explore Packages →
            </button>
          </div>

          <div className="mr-tours-grid">
            {TOUR_DESTINATIONS.map((dest) => (
              <article
                key={dest.title}
                className="mr-tour-card"
                onClick={() => handleTourSelect(dest.categoryKey)}
              >
                <img
                  src={dest.image}
                  alt={dest.title}
                  onError={(e) =>
                    handleVehicleImageError(e, "Cruiser Bike", dest.title)
                  }
                />
                <div className="mr-tour-scrim" />
                <div className="mr-tour-caption">
                  <div>
                    <h3>{dest.title}</h3>
                    <span>{dest.durationPrice}</span>
                  </div>
                  <span className="mr-tour-arrow" aria-hidden="true">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. WHY CHOOSE US / YOUR TRUSTED BIKE RENTAL PARTNER */}
      <section className="mr-section mr-partner-section">
        <div className="mr-partner-bg-art" aria-hidden="true">
          <img src={partnerRiderImg} alt="" className="mr-partner-bg-photo" />
          <div className="mr-partner-bg-mist" />
        </div>

        <div className="mr-container mr-partner-inner">
          <div className="mr-sec-header">
            <div>
              <span className="mr-muted-eyebrow">Why Choose Us</span>
              <h2 className="mr-dark-heading">Your Trusted Bike Rental Partner</h2>
            </div>
          </div>

          <div className="mr-partner-layout">
            <div className="mr-benefits-grid">
              {PARTNER_BENEFITS.map((benefit) => (
                <article key={benefit.title} className="mr-benefit-card">
                  <div className="mr-benefit-top">
                    <span className="mr-benefit-ico">{benefit.icon}</span>
                    <span className="mr-benefit-mini-arrow" aria-hidden="true">
                      →
                    </span>
                  </div>
                  <h3>{benefit.title}</h3>
                  <p>{benefit.description}</p>
                </article>
              ))}
            </div>
            <div className="mr-partner-spacer" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* 5. RENT IN 3 SIMPLE STEPS + SIDE CTA CARD */}
      <section className="mr-section mr-section-soft">
        <div className="mr-container">
          <div className="mr-sec-header">
            <div>
              <span className="mr-muted-eyebrow">How It Works</span>
              <h2 className="mr-dark-heading">Rent in 3 Simple Steps</h2>
            </div>
          </div>

          <div className="mr-steps-split">
            <div className="mr-three-steps-row">
              {SIMPLE_STEPS.map((step, index) => (
                <div key={step.num} className="mr-step-item-wrap">
                  <article className="mr-step-box">
                    <div className="mr-step-top">
                      <span className="mr-step-num">{step.num}</span>
                      <span className="mr-step-ico">{step.icon}</span>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </article>
                  {index < SIMPLE_STEPS.length - 1 && (
                    <span className="mr-step-connector" aria-hidden="true">
                      →
                    </span>
                  )}
                </div>
              ))}
            </div>

            <aside className="mr-side-cta-card">
              <svg
                className="mr-side-cta-art"
                viewBox="0 0 360 220"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M110,220 L235,88 L295,148 L360,72 L360,220 Z"
                  fill="#022c22"
                  fillOpacity="0.48"
                />
                <path
                  d="M165,220 C215,182 260,165 320,115 L360,150 L360,220 Z"
                  fill="#22c55e"
                  fillOpacity="0.22"
                />
                <path
                  d="M195,220 C225,186 270,172 308,142"
                  stroke="#86efac"
                  strokeOpacity="0.45"
                  strokeWidth="3"
                  fill="none"
                />
              </svg>
              <h3>Ready for Your Next Ride?</h3>
              <p>
                Pick your scooter or motorcycle online and get rolling from a nearby hub today.
              </p>
              <Link to="/vehicles" className="mr-side-cta-btn">
                Book Now →
              </Link>
            </aside>
          </div>
        </div>
      </section>

      {/* 6A. TRUSTED BY THOUSANDS OF RIDERS (REVIEWS) */}
      <section className="mr-section mr-section-white">
        <div className="mr-container">
          <div className="mr-sec-header">
            <div>
              <span className="mr-muted-eyebrow">What Our Customers Say</span>
              <h2 className="mr-dark-heading">Trusted by Thousands of Riders</h2>
            </div>

            <div className="mr-review-nav">
              <button
                type="button"
                aria-label="Previous rider reviews"
                onClick={handlePrevReviews}
                className="mr-review-nav-btn"
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Next rider reviews"
                onClick={handleNextReviews}
                className="mr-review-nav-btn"
              >
                →
              </button>
            </div>
          </div>

          <div className="mr-reviews-grid">
            {visibleReviews.map((review) => (
              <article key={review.name} className="mr-review-card">
                <div className="mr-review-row">
                  <RiderAvatar
                    src={review.avatar}
                    name={review.name}
                    initials={review.initials}
                  />
                  <div className="mr-review-content">
                    <p className="mr-review-quote">&ldquo;{review.quote}&rdquo;</p>
                    <strong className="mr-review-name">{review.name}</strong>
                    <div className="mr-review-stars" aria-label="5 out of 5 stars">
                      ★★★★★
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mr-review-dots" role="tablist" aria-label="Review pages">
            {REVIEW_PAGES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Show review set ${idx + 1}`}
                aria-selected={reviewPage === idx}
                onClick={() => setReviewPage(idx)}
                className={`mr-review-dot${reviewPage === idx ? " is-active" : ""}`}
              />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
