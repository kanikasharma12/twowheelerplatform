/**
 * Navbar.jsx — MotoRide White & Soft-Green (#16A34A) Customer Top Navigation Bar
 * Single-line desktop horizontal alignment with Bikes category dropdown and a
 * unified "My Profile" dropdown for logged-in customers (Notifications, KYC, Logout).
 */

import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import { useBranding } from "../../context/BrandingContext";
import NotificationsDrawer from "./NotificationsDrawer";
import "./Navbar.css";

const getNavLinkClass = ({ isActive }) =>
  `mr-navbar-link${isActive ? " is-active" : ""}`;

const VEHICLE_CATEGORIES = [
  { label: "All Bikes & Scooters", value: "" },
  { label: "Scooters", value: "Scooter" },
  { label: "Commuter Bikes", value: "Commuter" },
  { label: "Sports Bikes", value: "Sports" },
  { label: "Cruiser Bikes", value: "Cruiser" },
  { label: "Touring Bikes", value: "Touring" },
  { label: "Electric Two-Wheelers", value: "Electric" },
];

export default function Navbar() {
  const { user, isCustomerLoggedIn, logoutUser } = useAuth();
  const { branding } = useBranding();
  const booking = useBooking() || {};
  const { unreadNotificationCount = 0, setSelectedCategory } = booking;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const accordionRef = useRef(null);
  const profileWrapRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (accordionRef.current && !accordionRef.current.contains(event.target)) {
        setExploreOpen(false);
      }
      if (profileWrapRef.current && !profileWrapRef.current.contains(event.target)) {
        setProfileOpen(false);
        setDrawerOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setExploreOpen(false);
        setProfileOpen(false);
        setDrawerOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleExploreCategory = (categoryKey) => {
    setExploreOpen(false);
    if (categoryKey) {
      setSelectedCategory?.(categoryKey);
      navigate("/vehicles", { state: { category: categoryKey } });
    } else {
      setSelectedCategory?.("All");
      navigate("/vehicles");
    }
  };

  const rawKyc = String(user?.kycStatus || "pending").toLowerCase();
  const kycLabel = rawKyc.charAt(0).toUpperCase() + rawKyc.slice(1);
  const kycSubtitle =
    rawKyc === "verified"
      ? "Your identity is verified"
      : rawKyc === "rejected"
      ? "Verification needs attention"
      : rawKyc === "blocked"
      ? "Account verification blocked"
      : "Complete identity check";
  const kycBadgeColors =
    rawKyc === "verified"
      ? { bg: "#ecfdf5", color: "#16A34A" }
      : rawKyc === "blocked" || rawKyc === "rejected"
      ? { bg: "#fef2f2", color: "#dc2626" }
      : { bg: "#fffbeb", color: "#d97706" };

  return (
    <header className="mr-navbar">
      <div className="mr-navbar-inner">
        {/* Left: MotoRide Two-Wheeler Logo */}
        <Link to="/" className="mr-navbar-logo">
          <span className="mr-navbar-logo-mark">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt="MotoRide"
                style={{ width: "22px", height: "22px", objectFit: "contain", borderRadius: "4px" }}
              />
            ) : (
              <svg
                width="20"
                height="20"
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
            )}
          </span>
          <span>
            Moto<span style={{ color: "#16A34A" }}>Ride</span>
          </span>
        </Link>

        {/* Center: Clean Single-Line Horizontal Nav Links */}
        <nav
          aria-label="Primary Navigation"
          className={`mr-navbar-links${mobileMenuOpen ? " is-open" : ""}`}
          onClick={(e) => {
            if (e.target.closest("a")) setMobileMenuOpen(false);
          }}
        >
          <NavLink to="/" className={getNavLinkClass} end>
            Home
          </NavLink>

          <details
            ref={accordionRef}
            open={exploreOpen}
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            <summary
              onClick={(e) => {
                e.preventDefault();
                setExploreOpen((prev) => !prev);
              }}
              className="mr-navbar-bikes-trigger"
              style={{
                fontWeight: exploreOpen ? "600" : "500",
                color: exploreOpen ? "#16A34A" : "#334155",
                borderBottom: exploreOpen
                  ? "2px solid #16A34A"
                  : "2px solid transparent",
              }}
            >
              <span>Bikes</span>
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{
                  transform: exploreOpen ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 0.18s ease",
                }}
              >
                <path d="M3.5 6L8 10.5L12.5 6" />
              </svg>
            </summary>

            {exploreOpen && (
              <div
                role="menu"
                style={{
                  position: "absolute",
                  top: "calc(100% + 0.5rem)",
                  left: 0,
                  minWidth: "210px",
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  boxShadow: "0 14px 28px rgba(15, 23, 42, 0.1)",
                  padding: "0.4rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.15rem",
                  zIndex: 50,
                }}
              >
                {VEHICLE_CATEGORIES.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    onClick={() => handleExploreCategory(item.value)}
                    style={{
                      textAlign: "left",
                      background: "transparent",
                      border: "none",
                      borderRadius: "8px",
                      padding: "0.5rem 0.75rem",
                      fontSize: "0.85rem",
                      fontWeight: "500",
                      color: "#0F172A",
                      cursor: "pointer",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </details>

          <NavLink to="/pricing" className={getNavLinkClass}>
            Pricing
          </NavLink>

          <NavLink to="/about" className={getNavLinkClass}>
            About
          </NavLink>

          <NavLink to="/faqs" className={getNavLinkClass}>
            FAQs
          </NavLink>

          <NavLink to="/contact" className={getNavLinkClass}>
            Contact Us
          </NavLink>

          {isCustomerLoggedIn && (
            <>
              <NavLink to="/checkout" className={getNavLinkClass}>
                Checkout
              </NavLink>
              <NavLink to="/my-rides" className={getNavLinkClass}>
                My Rides
              </NavLink>
              <NavLink to="/account" className={getNavLinkClass}>
                Account &amp; KYC
              </NavLink>
            </>
          )}
        </nav>

        {/* Right: Single "My Profile" Dropdown (Logged-In Customer) or Guest Controls */}
        <div className="mr-navbar-actions">
          {isCustomerLoggedIn ? (
            <div ref={profileWrapRef} className="mr-navbar-profile-wrap">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setDrawerOpen(false);
                  setMobileMenuOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                className={`mr-navbar-profile-btn${profileOpen ? " is-open" : ""}`}
              >
                <span className="mr-navbar-profile-ico" aria-hidden="true">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <span>My Profile</span>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{
                    transform: profileOpen ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.18s ease",
                  }}
                >
                  <path d="M3.5 6L8 10.5L12.5 6" />
                </svg>
              </button>

              {profileOpen && (
                <div
                  className="mr-navbar-profile-menu"
                  role="menu"
                  aria-label="My Profile Menu"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Row 1: Notifications */}
                  <button
                    type="button"
                    role="menuitem"
                    className="mr-navbar-menu-row"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileOpen(false);
                      setMobileMenuOpen(false);
                      setDrawerOpen(true);
                    }}
                  >
                    <div className="mr-navbar-menu-row-left">
                      <span className="mr-navbar-menu-iconbox is-slate" aria-hidden="true">
                        <svg
                          width="19"
                          height="19"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                      </span>
                      <div className="mr-navbar-menu-text">
                        <span className="mr-navbar-menu-title">Notifications</span>
                        <span className="mr-navbar-menu-sub">View your latest updates</span>
                      </div>
                    </div>
                    {unreadNotificationCount > 0 && (
                      <span className="mr-navbar-menu-count-circle">
                        {unreadNotificationCount}
                      </span>
                    )}
                  </button>

                  {/* Row 2: KYC Verification */}
                  <button
                    type="button"
                    role="menuitem"
                    className="mr-navbar-menu-row"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileOpen(false);
                      setDrawerOpen(false);
                      setMobileMenuOpen(false);
                      navigate("/account");
                    }}
                  >
                    <div className="mr-navbar-menu-row-left">
                      <span className="mr-navbar-menu-iconbox is-emerald" aria-hidden="true">
                        <svg
                          width="19"
                          height="19"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                          <path d="m9 12 2 2 4-4" />
                        </svg>
                      </span>
                      <div className="mr-navbar-menu-text">
                        <span className="mr-navbar-menu-title">KYC Verification</span>
                        <span className="mr-navbar-menu-sub">{kycSubtitle}</span>
                      </div>
                    </div>
                    <span
                      className="mr-navbar-menu-kyc-pill"
                      style={{
                        backgroundColor: kycBadgeColors.bg,
                        color: kycBadgeColors.color,
                      }}
                    >
                      {rawKyc === "verified" && <span aria-hidden="true">✓</span>}
                      <span>{kycLabel}</span>
                    </span>
                  </button>

                  <div className="mr-navbar-menu-divider" />

                  {/* Row 3: Logout */}
                  <button
                    type="button"
                    role="menuitem"
                    className="mr-navbar-menu-row"
                    onClick={(e) => {
                      e.stopPropagation();
                      setProfileOpen(false);
                      setDrawerOpen(false);
                      setMobileMenuOpen(false);
                      logoutUser();
                      navigate("/login");
                    }}
                  >
                    <div className="mr-navbar-menu-row-left">
                      <span className="mr-navbar-menu-iconbox is-red" aria-hidden="true">
                        <svg
                          width="19"
                          height="19"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <polyline points="16 17 21 12 16 7" />
                          <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                      </span>
                      <span className="mr-navbar-menu-title is-danger">Logout</span>
                    </div>
                  </button>
                </div>
              )}

              <NotificationsDrawer
                isOpen={drawerOpen}
                onClose={() => setDrawerOpen(false)}
              />
            </div>
          ) : (
            <>
              <div ref={profileWrapRef} className="mr-navbar-profile-wrap">
                <button
                  type="button"
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  className="mr-navbar-alerts-btn"
                  style={{
                    border:
                      isCustomerLoggedIn && unreadNotificationCount > 0
                        ? "1px solid #bbf7d0"
                        : "1px solid #e2e8f0",
                    backgroundColor:
                      isCustomerLoggedIn && unreadNotificationCount > 0 ? "#f0fdf4" : "#f8fafc",
                    color: "#0F172A",
                  }}
                >
                  <span>Alerts</span>
                  {isCustomerLoggedIn && unreadNotificationCount > 0 && (
                    <span className="mr-navbar-alerts-count">
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>

                <NotificationsDrawer
                  isOpen={drawerOpen}
                  onClose={() => setDrawerOpen(false)}
                />
              </div>

              <Link to="/login" className="mr-navbar-login-cta">
                <span>Login / Sign Up</span>
              </Link>
            </>
          )}
          <button
            type="button"
            className="mr-navbar-mobile-toggle"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
