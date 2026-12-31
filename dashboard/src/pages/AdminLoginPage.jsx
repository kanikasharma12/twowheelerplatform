/**
 * AdminLoginPage.jsx — Dedicated isolated 50/50 Operations Portal Login
 * Matches the dark emerald/charcoal India fleet showcase left panel
 * and clean white right login card with support bar & go-back link.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useBranding } from "../context/BrandingContext";
import adminFleetDuoImg from "../assets/admin-fleet-duo.jpg";
import "./AdminLoginPage.css";

const PUBLIC_SITE_URL =
  import.meta.env.VITE_PUBLIC_SITE_URL ||
  import.meta.env.VITE_CLIENT_URL ||
  (import.meta.env.DEV ? "http://localhost:5173" : "https://twowheelerplatformwp.vercel.app");

export default function AdminLoginPage() {
  const { loginStaff } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" });
  const [helpMessage, setHelpMessage] = useState("");

  const handleStaffLogin = async (e) => {
    e.preventDefault();
    setHelpMessage("");
    const nextErrors = { email: "", password: "" };
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Please enter a valid MotoRide admin email.";
    }
    if (!password) {
      nextErrors.password = "Password is required.";
    }

    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      setError("");
      return;
    }

    setFieldErrors({ email: "", password: "" });
    setError("");
    setIsSubmitting(true);
    try {
      await loginStaff({ email: trimmedEmail, password, keepSignedIn });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mr-admin-auth">
      {/* LEFT PANEL: DARK OPERATIONS SHOWCASE */}
      <aside className="mr-admin-left">
        {/* Stylized India Hub Network Background */}
        <svg
          className="mr-admin-map-bg"
          viewBox="0 0 700 860"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="indiaNodeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#4ade80" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle India landmass outline + internal regional arcs */}
          <g fill="rgba(22, 163, 74, 0.06)" stroke="rgba(74, 222, 128, 0.2)" strokeWidth="1.2">
            <path d="M352 68 L398 92 L430 132 L422 170 L468 208 L525 224 L568 258 L612 252 L642 288 L602 332 L578 360 L542 368 L528 424 L478 468 L448 532 L412 608 L380 688 L350 762 L322 710 L292 622 L272 536 L248 456 L216 404 L178 368 L188 332 L236 312 L222 258 L270 218 L292 162 L318 118 Z" />
          </g>

          {/* Subtle city-to-city connectivity lines */}
          <g fill="none" stroke="rgba(74, 222, 128, 0.26)" strokeWidth="1.15" strokeDasharray="3 4">
            <path d="M342 162 L356 244 L298 320 L318 470 L368 598" />
            <path d="M356 244 L452 292 L494 374 L436 498 L368 598" />
            <path d="M298 320 L254 366 L296 446 L436 498" />
            <path d="M356 244 L402 360 L348 428 L318 470" />
            <path d="M452 292 L548 312 L528 424" />
          </g>

          {/* Glowing Hub Nodes */}
          {[
            [342, 162],
            [356, 244],
            [298, 320],
            [254, 366],
            [402, 360],
            [452, 292],
            [548, 312],
            [494, 374],
            [318, 470],
            [436, 498],
            [368, 598],
            [352, 682],
          ].map(([cx, cy]) => (
            <g key={`${cx}-${cy}`}>
              <circle cx={cx} cy={cy} r="13" fill="url(#indiaNodeGlow)" opacity="0.55" />
              <circle cx={cx} cy={cy} r="3.2" fill="#4ade80" />
            </g>
          ))}
        </svg>

        <div className="mr-admin-left-top">
          <div className="mr-admin-brand">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt="MotoRide"
                style={{
                  height: "44px",
                  width: "auto",
                  maxWidth: "175px",
                  objectFit: "contain",
                  display: "block",
                  background: "transparent",
                  border: "none",
                  padding: 0,
                  borderRadius: 0,
                  boxShadow: "none",
                }}
              />
            ) : (
              <span className="mr-admin-brand-mark" aria-hidden="true">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="5.5" cy="17.5" r="3.25" />
                  <circle cx="18.5" cy="17.5" r="3.25" />
                  <path d="M9 17.5h6l-1.8-6.5H9.5" />
                  <path d="M13.5 11h3.5l1.5 6.5" />
                  <path d="M15.5 8h2.5" />
                </svg>
              </span>
            )}
            <div className="mr-admin-brand-stack">
              <span className="mr-admin-brand-name">MotoRide</span>
              <span className="mr-admin-brand-sub">Admin &amp; Fleet Control</span>
            </div>
          </div>

          <h1 className="mr-admin-hero-title">
            The Ultimate Control Center for Your <span>Fleet.</span>
          </h1>

          <p className="mr-admin-hero-sub">
            Monitor real-time rentals, bike tracking, maintenance schedules, and
            earnings across India.
          </p>
        </div>

        {/* Lower Left Showcase: 3 Stacked KPI Cards + Indian Scooter/ADV Duo + Mini Chart */}
        <div className="mr-admin-showcase">
          <div className="mr-admin-metrics-col">
            <div className="mr-admin-metric-card">
              <div className="mr-admin-metric-head">
                <strong className="mr-admin-metric-value">₹4.2L</strong>
                <svg className="mr-admin-sparkline" viewBox="0 0 60 26" fill="none" aria-hidden="true">
                  <path
                    d="M3 21 L15 17 L27 19 L40 10 L56 4"
                    stroke="#4ade80"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="56" cy="4" r="2.5" fill="#4ade80" />
                </svg>
              </div>
              <span className="mr-admin-metric-label">Today&apos;s Revenue</span>
              <span className="mr-admin-metric-meta is-up">↑ +12.4% vs yesterday</span>
            </div>

            <div className="mr-admin-metric-card">
              <strong className="mr-admin-metric-value">482</strong>
              <span className="mr-admin-metric-label">Bikes Active</span>
              <span className="mr-admin-metric-meta">
                <span className="mr-admin-dot-green" aria-hidden="true" />
                94% Fleet Utilization
              </span>
            </div>

            <div className="mr-admin-metric-card">
              <strong className="mr-admin-metric-value">18</strong>
              <span className="mr-admin-metric-label">Hubs Online</span>
              <span className="mr-admin-metric-meta">
                <span className="mr-admin-dot-green" aria-hidden="true" />
                Live Operational Status
              </span>
            </div>
          </div>

          <div className="mr-admin-visual-stage">
            <div className="mr-admin-chart-tile" aria-hidden="true">
              <svg viewBox="0 0 120 74" fill="none">
                <g stroke="rgba(148,163,184,0.16)" strokeWidth="1">
                  <line x1="8" y1="16" x2="112" y2="16" />
                  <line x1="8" y1="36" x2="112" y2="36" />
                  <line x1="8" y1="56" x2="112" y2="56" />
                  <line x1="34" y1="8" x2="34" y2="66" />
                  <line x1="64" y1="8" x2="64" y2="66" />
                  <line x1="94" y1="8" x2="94" y2="66" />
                </g>
                <path
                  d="M12 58 L36 42 L60 46 L86 24 L108 12"
                  stroke="#4ade80"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="36" cy="42" r="3.4" fill="#4ade80" />
                <circle cx="60" cy="46" r="3.4" fill="#4ade80" />
                <circle cx="86" cy="24" r="3.4" fill="#4ade80" />
                <circle cx="108" cy="12" r="3.8" fill="#86efac" />
              </svg>
            </div>

            <img
              src={adminFleetDuoImg}
              alt="MotoRide electric scooter and adventure touring motorcycle fleet"
              className="mr-admin-duo-img"
            />
          </div>
        </div>

        <div className="mr-admin-left-footer">
          {branding?.footerText || "© 2026 Powered by Vibrantick Infotech Solutions | All rights reserved."}
        </div>
      </aside>

      {/* RIGHT PANEL: CLEAN ADMIN LOGIN CARD */}
      <main className="mr-admin-right">
        <div className="mr-admin-card-wrap">
          <section className="mr-admin-card" aria-label="Admin Portal Login">
            <div className="mr-admin-card-header">
              <span className="mr-admin-portal-badge">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                SECURE OPERATIONS PORTAL
              </span>

              <h2 className="mr-admin-card-title">Welcome Back, Admin</h2>
              <p className="mr-admin-card-sub">
                Access MotoRide Fleet Management &amp; Operations
              </p>
            </div>

            {error && <p className="mr-admin-error">{error}</p>}
            {helpMessage && <p className="mr-admin-info-note">{helpMessage}</p>}

            <form className="mr-admin-form" onSubmit={handleStaffLogin} noValidate>
              <label className="mr-admin-field">
                <span className="mr-admin-label">Admin Work Email</span>
                <div className="mr-admin-input-wrap">
                  <span className="mr-admin-input-ico" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: "" }));
                      }
                      if (error) setError("");
                    }}
                    placeholder="Enter admin email"
                    className={`mr-admin-input${fieldErrors.email ? " is-invalid" : ""}`}
                    aria-invalid={Boolean(fieldErrors.email)}
                    autoComplete="off"
                  />
                </div>
                {fieldErrors.email && (
                  <span className="mr-admin-field-error" role="alert">
                    {fieldErrors.email}
                  </span>
                )}
              </label>

              <div className="mr-admin-field">
                <div className="mr-admin-label-row">
                  <label htmlFor="admin-access-code" className="mr-admin-label">
                    Access Code / Password
                  </label>
                  <button
                    type="button"
                    className="mr-admin-forgot-btn"
                    onClick={() =>
                      setHelpMessage(
                        "To reset your workstation access code, contact MotoRide IT Helpdesk at +91 98765 43210 or ops-support@motoride.in."
                      )
                    }
                  >
                    Forgot access code?
                  </button>
                </div>

                <div className="mr-admin-input-wrap">
                  <span className="mr-admin-input-ico" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <input
                    id="admin-access-code"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: "" }));
                      }
                      if (error) setError("");
                    }}
                    placeholder="Enter password"
                    className={`mr-admin-input has-toggle${fieldErrors.password ? " is-invalid" : ""}`}
                    aria-invalid={Boolean(fieldErrors.password)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="mr-admin-eye-btn"
                    aria-label={showPassword ? "Hide access code" : "Show access code"}
                  >
                    {showPassword ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className="mr-admin-field-error" role="alert">
                    {fieldErrors.password}
                  </span>
                )}
              </div>

              <label className="mr-admin-check-row">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                />
                <span>Keep me signed in on this workstation</span>
              </label>

              <button type="submit" className="mr-admin-submit-btn" disabled={isSubmitting}>
                <span>{isSubmitting ? "Signing In..." : "Sign In to Admin Workspace"}</span>
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <div className="mr-admin-helpdesk-bar">
              <span>Issues signing in? Reach IT Helpdesk:</span>
              <a
                href="mailto:ops-support@motoride.in"
                className="mr-admin-desk-pill"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Support Desk
              </a>
              <span className="mr-admin-desk-call">Call +91 98765 43210</span>
            </div>
          </section>

          <a
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mr-admin-back-link"
          >
            ← Go back to Customer Website
          </a>
        </div>
      </main>
    </div>
  );
}
