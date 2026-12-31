/**
 * Clean dark (#0F172A) MotoRide footer matching the homepage reference with
 * brand mark, Quick Links, Support links, social icons, newsletter input, and bottom bar.
 */
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { API_ROOT } from "../../utils/apiBase";
import { useBranding } from "../../context/BrandingContext";

const QUICK_LINKS = [
  { label: "Home", to: "/", end: true },
  { label: "Bikes", to: "/vehicles" },
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "Contact Us", to: "/contact" },
];

const SUPPORT_LINKS = [
  { label: "FAQs", to: "/faqs" },
  { label: "My Rides", to: "/my-rides" },
  { label: "Account & KYC", to: "/account" },
  { label: "Contact Support", to: "/contact" },
];

const SOCIAL_LINKS = [
  {
    name: "Facebook",
    href: "https://facebook.com",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "https://instagram.com",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    href: "https://youtube.com",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
        <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "https://linkedin.com",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
];

export default function Footer() {
  const { branding } = useBranding();
  const [email, setEmail] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (isSubscribing) return;
    if (!email.trim() || !email.includes("@")) {
      setIsError(true);
      setStatusMessage("Please enter a valid email address.");
      return;
    }
    setIsSubscribing(true);
    try {
      const response = await fetch(`${API_ROOT}/contact/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "Could not subscribe right now.");
      }
      setIsError(false);
      setStatusMessage(data?.message || "Subscribed! We'll send bike & trip updates soon.");
      setEmail("");
    } catch (err) {
      setIsError(true);
      setStatusMessage(err instanceof Error ? err.message : "Subscription failed.");
    } finally {
      setIsSubscribing(false);
    }
  };

  return (
    <footer id="footer-info" className="mr-footer">
      <div className="mr-footer-inner">
        {/* Column 1: Brand & Tagline */}
        <div>
          <Link to="/" className="mr-footer-brand-row">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt="MotoRide"
                style={{
                  height: "44px",
                  width: "auto",
                  maxWidth: "185px",
                  objectFit: "contain",
                  display: "block",
                  background: "transparent",
                  border: "none",
                  padding: 0,
                  borderRadius: 0,
                  boxShadow: "none",
                  flexShrink: 0,
                }}
              />
            ) : (
              <span className="mr-footer-brand-mark">
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 28 28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="7" cy="19.5" r="3.5" />
                  <circle cx="21" cy="19.5" r="3.5" />
                  <path d="M10.5 19.5h7" />
                  <path d="M14 19.5v-8l4.5-3.5H21" />
                </svg>
              </span>
            )}
            <strong className="mr-footer-brand-name">
              Moto<span>Ride</span>
            </strong>
          </Link>

          <p className="mr-footer-summary">
            Rent • Ride • Explore. Dependable scooters, commuter bikes, and mountain tourers across local city hubs.
          </p>

          <div className="mr-footer-contact-inline">
            <span>+91 98765 43210 • 24/7 Helpline</span>
            <span>hello@motoride.in</span>
          </div>
        </div>

        {/* Column 2: Quick Links */}
        <div>
          <span className="mr-footer-heading">Quick Links</span>
          <nav aria-label="Footer Quick Links" className="mr-footer-links">
            {QUICK_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `mr-footer-link${isActive ? " active" : ""}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Column 3: Support Links */}
        <div>
          <span className="mr-footer-heading">Support</span>
          <nav aria-label="Footer Support Links" className="mr-footer-links">
            {SUPPORT_LINKS.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  `mr-footer-link${isActive ? " active" : ""}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Column 4: Social Icons */}
        <div>
          <span className="mr-footer-heading">Follow Us</span>
          <p className="mr-footer-newsletter-desc">
            Route guides, rider stories &amp; hub updates.
          </p>
          <div className="mr-footer-socials">
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noreferrer"
                aria-label={`MotoRide on ${social.name}`}
                title={social.name}
                className="mr-footer-social"
              >
                {social.icon}
              </a>
            ))}
          </div>
        </div>

        {/* Column 5: Newsletter */}
        <div>
          <span className="mr-footer-heading">Subscribe to our newsletter</span>
          <p className="mr-footer-newsletter-desc">
            Get seasonal bike rental offers and new trip routes.
          </p>

          <form onSubmit={handleSubscribe} className="mr-footer-form" noValidate>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              aria-label="Enter your email for newsletter"
              className="mr-footer-input"
            />
            <button type="submit" className="mr-footer-submit">
              Subscribe
            </button>
          </form>

          {statusMessage && (
            <p className={`mr-footer-status${isError ? " is-error" : ""}`}>
              {statusMessage}
            </p>
          )}
        </div>
      </div>

      <div className="mr-footer-bottom">
        <span>
          {branding?.footerText ||
            `© ${new Date().getFullYear()} MotoRide | Designed and developed by Vibrantick Infotech Solutions.`}
        </span>
        <span className="mr-footer-bottom-meta">
          <span>Two-Wheeler Rentals</span>
          <span>•</span>
          <span className="mr-footer-bottom-accent">Free Helmet With Every Ride</span>
        </span>
      </div>
    </footer>
  );
}
