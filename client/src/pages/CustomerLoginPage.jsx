/**
 * CustomerLoginPage.jsx — Bright split-panel Login & Sign Up page matching
 * MotoRide white + green (#16A34A) theme and 1440px container alignment.
 */

import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { API_ROOT } from "../utils/apiBase";
import { handleVehicleImageError } from "../utils/imageFallback";
import scenicRiderImg from "../assets/hero-rider.jpg";

const postAuthRequest = async (endpoint, payload) => {
  let response;
  try {
    response = await fetch(`${API_ROOT}/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Cannot reach the MotoRide server. Check that the backend is running.");
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The MotoRide server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(data?.message || `Authentication failed (HTTP ${response.status}).`);
  }
  if (!data?.token || !data?.user) {
    throw new Error("The authentication response did not include a token and user.");
  }
  return data;
};

export default function CustomerLoginPage() {
  const { isCustomerLoggedIn, saveBackendSession, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const intendedTarget = location.state?.from;
  const redirectPath = intendedTarget?.pathname || "/vehicles";
  const redirectState = intendedTarget?.state;
  const expiredBannerText =
    sessionExpiredMessage ||
    (location.state?.sessionExpired ? "Your session has expired. Please log in again." : "");

  const [mode, setMode] = useState("login"); // "login" | "register"
  const [loginMethod, setLoginMethod] = useState("password"); // "otp" | "password" | "forgot"

  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpHint, setOtpHint] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [forgotStep, setForgotStep] = useState("request"); // "request" | "reset"
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [resetHint, setResetHint] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [registrationPassword, setRegistrationPassword] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");

  const cleanDigits = (value) => value.replace(/\D/g, "").slice(0, 10);

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setError("");
    setSuccessMsg("");
    setOtpSent(false);
    setOtp("");
    setOtpHint("");
    setResetHint("");
    if (nextMode === "login" && loginMethod === "forgot") {
      setLoginMethod("password");
    }
  };

  const handleForgotRequest = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const cleanEmail = resetEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setSuccessMsg("");
    setResetHint("");
    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_ROOT}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Failed to request reset (HTTP ${response.status}).`);
      }
      setForgotStep("reset");
      setResetToken("");
      setNewPassword("");
      setConfirmNewPassword("");
      setResetHint(
        data?.devResetToken
          ? `${data.message} (Dev test token: ${data.devResetToken})`
          : data?.message ||
            "If an account exists for that email, a password reset token has been generated."
      );
    } catch (forgotError) {
      setError(
        forgotError instanceof Error
          ? forgotError.message
          : "Could not process password reset request."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!resetToken.trim()) {
      setError("Please enter the password reset token.");
      return;
    }
    if (newPassword.trim().length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setSuccessMsg("");
    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_ROOT}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: resetToken.trim(),
          password: newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Password reset failed (HTTP ${response.status}).`);
      }
      setEmail(resetEmail.trim() || email);
      setPassword("");
      setResetToken("");
      setNewPassword("");
      setConfirmNewPassword("");
      setResetHint("");
      setForgotStep("request");
      setLoginMethod("password");
      setSuccessMsg(data?.message || "Password reset successful. Please sign in.");
    } catch (resetError) {
      setError(
        resetError instanceof Error ? resetError.message : "Could not reset password."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const digits = cleanDigits(phone);
    if (digits.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setError("");
    setOtpHint("");
    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_ROOT}/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: `+91 ${digits}` }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Failed to send OTP (HTTP ${response.status}).`);
      }
      setOtpSent(true);
      setOtp("");
      setOtpHint(
        data?.devOtp
          ? `OTP sent! (Dev test OTP: ${data.devOtp})`
          : "OTP sent to your registered mobile number."
      );
    } catch (otpError) {
      setError(otpError instanceof Error ? otpError.message : "Could not send OTP.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const digits = cleanDigits(phone);
    const cleanOtp = otp.trim();
    if (digits.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!/^\d{4,6}$/.test(cleanOtp)) {
      setError("Please enter the 6-digit OTP.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const data = await postAuthRequest("verify-otp", {
        phone: `+91 ${digits}`,
        otp: cleanOtp,
      });
      saveBackendSession(data);
      clearSessionExpiredMessage?.();
      navigate(redirectPath, { replace: true, state: redirectState });
    } catch (verifyError) {
      setError(
        verifyError instanceof Error ? verifyError.message : "Invalid or expired OTP."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.trim().length < 4) {
      setError("Please enter your password (at least 4 characters).");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const data = await postAuthRequest("login", {
        email: email.trim(),
        password,
      });
      saveBackendSession(data);
      clearSessionExpiredMessage?.();
      navigate(redirectPath, { replace: true, state: redirectState });
    } catch (loginError) {
      setError(
        loginError instanceof Error ? loginError.message : "Could not log in. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const digits = cleanDigits(phone);
    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (digits.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (registrationPassword.trim().length < 6) {
      setError("Please enter a password with at least 6 characters.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const data = await postAuthRequest("register", {
        name: name.trim(),
        email: email.trim(),
        phone: `+91 ${digits}`,
        password: registrationPassword,
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: emergencyContactPhone.trim(),
      });
      clearSessionExpiredMessage?.();
      saveBackendSession(data);
      navigate(intendedTarget ? redirectPath : "/account", {
        replace: true,
        state: intendedTarget ? redirectState : { nextPath: redirectPath },
      });
    } catch (registerError) {
      setError(
        registerError instanceof Error
          ? registerError.message
          : "Could not create your account. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isCustomerLoggedIn) {
    return <Navigate to={redirectPath} state={redirectState} replace />;
  }

  return (
    <section className="mr-auth-section">
      <style>{`
        .mr-auth-section {
          width: min(1440px, 96%);
          margin: 0 auto;
          padding: 3.5rem 2rem;
          box-sizing: border-box;
        }

        .mr-auth-card {
          max-width: 960px;
          min-height: 500px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr);
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid #e2e8f0;
          background-color: #ffffff;
          box-shadow: 0 18px 40px rgba(15, 23, 42, 0.08);
        }

        .mr-auth-visual {
          position: relative;
          min-height: 500px;
          background-color: #064e3b;
          color: #ffffff;
          padding: 2.5rem 2.25rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          text-align: left;
          overflow: hidden;
        }

        .mr-auth-photo {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 96% 66%;
          transform: scale(1.16);
          transform-origin: 88% 72%;
          display: block;
        }

        .mr-auth-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            180deg,
            rgba(6, 78, 59, 0.84) 0%,
            rgba(15, 23, 42, 0.14) 44%,
            rgba(15, 23, 42, 0.24) 68%,
            rgba(6, 78, 59, 0.9) 100%
          );
          pointer-events: none;
        }

        .mr-auth-visual-top,
        .mr-auth-visual-bottom {
          position: relative;
          z-index: 1;
        }

        .mr-auth-visual-title {
          margin: 0;
          font-size: 1.85rem;
          font-weight: 800;
          color: #ffffff;
          line-height: 1.18;
          letter-spacing: -0.02em;
        }

        .mr-auth-visual-sub {
          margin: 0.65rem 0 0;
          font-size: 0.94rem;
          line-height: 1.5;
          color: #ecfdf5;
          max-width: 34ch;
        }

        .mr-auth-visual-bottom {
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
          padding: 0.55rem 0.9rem;
          border-radius: 10px;
          background-color: rgba(6, 78, 59, 0.55);
          border: 1px solid rgba(187, 247, 208, 0.35);
          font-size: 0.82rem;
          font-weight: 600;
          color: #dcfce7;
          width: fit-content;
          backdrop-filter: blur(4px);
        }

        .mr-auth-form-panel {
          padding: 3.25rem 2.5rem;
          text-align: left;
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
          box-sizing: border-box;
        }

        .mr-auth-heading {
          margin: 0;
          font-size: 1.65rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
        }

        .mr-auth-sub {
          margin: 0.35rem 0 1.4rem;
          font-size: 0.9rem;
          color: #64748b;
        }

        .mr-auth-tabs {
          display: flex;
          gap: 0.25rem;
          background-color: #f1f5f9;
          padding: 0.28rem;
          border-radius: 12px;
          margin-bottom: 1.35rem;
        }

        .mr-auth-tab {
          flex: 1;
          padding: 0.58rem 0.9rem;
          border: none;
          border-radius: 9px;
          background-color: transparent;
          color: #64748b;
          font-family: inherit;
          font-size: 0.86rem;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
        }

        .mr-auth-tab.is-active {
          background-color: #ffffff;
          color: #0f172a;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
        }

        .mr-auth-label {
          display: block;
          font-size: 0.83rem;
          font-weight: 600;
          color: #334155;
          margin-bottom: 0.4rem;
        }

        .mr-auth-phone-group {
          display: flex;
          align-items: stretch;
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          overflow: hidden;
          background-color: #ffffff;
          margin-bottom: 1rem;
          box-sizing: border-box;
          transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }

        .mr-auth-phone-group:focus-within {
          border-color: #16a34a;
          box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.12);
        }

        .mr-auth-prefix {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0 0.9rem;
          background-color: #f8fafc;
          border-right: 1px solid #cbd5e1;
          color: #334155;
          font-size: 0.88rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .mr-auth-phone-input {
          flex: 1;
          min-width: 0;
          padding: 0.72rem 0.85rem;
          border: none;
          background: transparent;
          color: #0f172a;
          font-family: inherit;
          font-size: 0.9rem;
          outline: none;
        }

        .mr-auth-input {
          width: 100%;
          padding: 0.72rem 0.85rem;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          background-color: #ffffff;
          color: #0f172a;
          font-family: inherit;
          font-size: 0.9rem;
          margin-bottom: 0.95rem;
          box-sizing: border-box;
          outline: none;
          transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }

        .mr-auth-input:focus {
          border-color: #16a34a;
          box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.12);
        }

        .mr-auth-phone-input::placeholder,
        .mr-auth-input::placeholder {
          color: #94a3b8;
        }

        .mr-auth-emergency-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.65rem;
        }

        .mr-auth-submit {
          width: 100%;
          height: 46px;
          border-radius: 10px;
          border: none;
          background-color: #16a34a;
          color: #ffffff;
          font-family: inherit;
          font-size: 0.92rem;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.16s ease;
        }

        .mr-auth-submit:hover {
          background-color: #15803d;
        }

        .mr-auth-method-toggle {
          margin-top: 0.95rem;
          text-align: center;
        }

        .mr-auth-toggle-btn {
          border: none;
          background: none;
          padding: 0.25rem;
          font-family: inherit;
          font-size: 0.83rem;
          font-weight: 600;
          color: #475569;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .mr-auth-toggle-btn:hover {
          color: #16a34a;
        }

        .mr-auth-error {
          margin: 0 0 0.85rem;
          padding: 0.55rem 0.75rem;
          border-radius: 8px;
          background-color: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
          font-size: 0.83rem;
          font-weight: 600;
        }

        .mr-auth-staff-note {
          margin: 1.45rem 0 0;
          padding-top: 1rem;
          border-top: 1px solid #f1f5f9;
          font-size: 0.8rem;
          color: #64748b;
        }

        .mr-auth-staff-link {
          color: #16a34a;
          font-weight: 700;
          text-decoration: none;
        }

        .mr-auth-staff-link:hover {
          text-decoration: underline;
        }

        @media (max-width: 860px) {
          .mr-auth-card {
            grid-template-columns: 1fr;
          }

          .mr-auth-visual {
            min-height: 280px;
            padding: 2rem 1.75rem;
          }

          .mr-auth-form-panel {
            padding: 2.5rem 1.75rem;
          }
        }

        @media (max-width: 640px) {
          .mr-auth-section {
            padding: 2rem 1rem;
          }

          .mr-auth-visual {
            min-height: 250px;
            padding: 1.5rem 1.25rem;
          }

          .mr-auth-form-panel {
            padding: 2rem 1.25rem;
          }

          .mr-auth-emergency-row {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="mr-auth-card">
        {/* Left Scenic Highway Visual Panel */}
        <div className="mr-auth-visual">
          <img
            src={scenicRiderImg}
            alt="Helmeted motorcycle rider cruising along a bright alpine highway"
            onError={(e) => handleVehicleImageError(e, "Cruiser Bike", "MotoRide")}
            className="mr-auth-photo"
          />
          <div className="mr-auth-overlay" aria-hidden="true" />

          <div className="mr-auth-visual-top">
            <h2 className="mr-auth-visual-title">Book Your Ride in Minutes</h2>
            <p className="mr-auth-visual-sub">
              Sign in to manage bookings, unlock hub pickup, and hit the road.
            </p>
          </div>

          <div className="mr-auth-visual-bottom">
            ✓ Free Helmet &amp; Lock • ✓ Instant Hub Pickup
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="mr-auth-form-panel">
          <h1 className="mr-auth-heading">
            {mode === "login" ? "Login" : "Create Account"}
          </h1>
          <p className="mr-auth-sub">
            {mode === "login"
              ? "Enter your details to continue"
              : "Sign up for fast two-wheeler bookings"}
          </p>

          <div className="mr-auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              disabled={isSubmitting}
              aria-selected={mode === "login"}
              onClick={() => handleModeSwitch("login")}
              className={`mr-auth-tab${mode === "login" ? " is-active" : ""}`}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              disabled={isSubmitting}
              aria-selected={mode === "register"}
              onClick={() => handleModeSwitch("register")}
              className={`mr-auth-tab${mode === "register" ? " is-active" : ""}`}
            >
              Sign Up
            </button>
          </div>

          {expiredBannerText && !error && (
            <p
              role="alert"
              style={{
                margin: "0 0 0.85rem",
                padding: "0.6rem 0.75rem",
                borderRadius: "8px",
                backgroundColor: "#fffbeb",
                border: "1px solid #fde68a",
                color: "#92400e",
                fontSize: "0.84rem",
                fontWeight: "600",
              }}
            >
              {expiredBannerText}
            </p>
          )}
          {error && <p className="mr-auth-error">{error}</p>}
          {successMsg && (
            <p
              style={{
                margin: "0 0 0.85rem",
                padding: "0.6rem 0.75rem",
                borderRadius: "8px",
                backgroundColor: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#15803d",
                fontSize: "0.84rem",
                fontWeight: "600",
              }}
            >
              {successMsg}
            </p>
          )}

          {mode === "login" ? (
            loginMethod === "forgot" ? (
              forgotStep === "request" ? (
                <form onSubmit={handleForgotRequest} noValidate>
                  <p className="mr-auth-sub">
                    Enter your registered email address to receive a password reset token.
                  </p>
                  <label htmlFor="mr-forgot-email" className="mr-auth-label">
                    Email Address
                  </label>
                  <input
                    id="mr-forgot-email"
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Enter your registered email"
                    className="mr-auth-input"
                  />

                  <button type="submit" className="mr-auth-submit" disabled={isSubmitting}>
                    {isSubmitting ? "Sending..." : "Send Reset Token"}
                  </button>

                  <div className="mr-auth-method-toggle">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setLoginMethod("password");
                        setError("");
                        setSuccessMsg("");
                      }}
                      className="mr-auth-toggle-btn"
                    >
                      ← Back to Email Login
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} noValidate>
                  {resetHint && (
                    <p
                      style={{
                        margin: "0 0 0.75rem",
                        padding: "0.55rem 0.75rem",
                        borderRadius: "8px",
                        backgroundColor: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        color: "#15803d",
                        fontSize: "0.82rem",
                        fontWeight: "600",
                        wordBreak: "break-word",
                      }}
                    >
                      {resetHint}
                    </p>
                  )}

                  <label htmlFor="mr-reset-token" className="mr-auth-label">
                    Reset Token
                  </label>
                  <input
                    id="mr-reset-token"
                    type="text"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Paste your reset token"
                    className="mr-auth-input"
                  />

                  <label htmlFor="mr-reset-new-password" className="mr-auth-label">
                    New Password
                  </label>
                  <input
                    id="mr-reset-new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="mr-auth-input"
                  />

                  <label htmlFor="mr-reset-confirm-password" className="mr-auth-label">
                    Confirm New Password
                  </label>
                  <input
                    id="mr-reset-confirm-password"
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="mr-auth-input"
                  />

                  <button type="submit" className="mr-auth-submit" disabled={isSubmitting}>
                    {isSubmitting ? "Resetting..." : "Reset Password"}
                  </button>

                  <div className="mr-auth-method-toggle" style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setForgotStep("request");
                        setError("");
                      }}
                      className="mr-auth-toggle-btn"
                    >
                      Request New Token
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setLoginMethod("password");
                        setForgotStep("request");
                        setError("");
                      }}
                      className="mr-auth-toggle-btn"
                    >
                      ← Back to Login
                    </button>
                  </div>
                </form>
              )
            ) : loginMethod === "otp" ? (
              <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} noValidate>
                <p className="mr-auth-sub">
                  Sign in with a one-time verification code sent to your registered mobile number.
                </p>
                {otpHint && (
                  <p
                    style={{
                      margin: "0 0 0.75rem",
                      padding: "0.55rem 0.75rem",
                      borderRadius: "8px",
                      backgroundColor: "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      color: "#15803d",
                      fontSize: "0.82rem",
                      fontWeight: "600",
                    }}
                  >
                    {otpHint}
                  </p>
                )}
                <label htmlFor="mr-login-phone" className="mr-auth-label">
                  Mobile Number
                </label>
                <div className="mr-auth-phone-group">
                  <span className="mr-auth-prefix">+91</span>
                  <input
                    id="mr-login-phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(cleanDigits(e.target.value))}
                    placeholder="Enter 10-digit mobile number"
                    className="mr-auth-phone-input"
                  />
                </div>

                {otpSent && (
                  <>
                    <label htmlFor="mr-login-otp" className="mr-auth-label">
                      Enter 6-Digit OTP
                    </label>
                    <input
                      id="mr-login-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      className="mr-auth-input"
                    />
                  </>
                )}

                <button type="submit" className="mr-auth-submit" disabled={isSubmitting}>
                  {isSubmitting
                    ? "Please wait..."
                    : otpSent
                    ? "Verify OTP & Continue"
                    : "Send OTP"}
                </button>

                {otpSent && (
                  <div style={{ marginTop: "0.55rem", textAlign: "center" }}>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSendOtp}
                      className="mr-auth-toggle-btn"
                    >
                      Resend OTP
                    </button>
                  </div>
                )}

                <div className="mr-auth-method-toggle">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setLoginMethod("password");
                      setOtpSent(false);
                      setError("");
                    }}
                    className="mr-auth-toggle-btn"
                  >
                    or continue with Email / Password
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handlePasswordLogin} noValidate>
                <label htmlFor="mr-login-email" className="mr-auth-label">
                  Email Address
                </label>
                <input
                  id="mr-login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="mr-auth-input"
                />

                <label htmlFor="mr-login-password" className="mr-auth-label">
                  Password
                </label>
                <input
                  id="mr-login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mr-auth-input"
                />

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "-0.35rem", marginBottom: "0.65rem" }}>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setLoginMethod("forgot");
                      setForgotStep("request");
                      setResetEmail(email.trim());
                      setError("");
                      setSuccessMsg("");
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      color: "#15803d",
                      fontSize: "0.82rem",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>

                <button type="submit" className="mr-auth-submit" disabled={isSubmitting}>
                  {isSubmitting ? "Signing In..." : "Login & Continue"}
                </button>

                <div className="mr-auth-method-toggle">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setLoginMethod("otp");
                      setError("");
                    }}
                    className="mr-auth-toggle-btn"
                  >
                    or continue with Mobile OTP
                  </button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={handleRegister} noValidate>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name *"
                aria-label="Full Name"
                className="mr-auth-input"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                aria-label="Email Address"
                className="mr-auth-input"
              />

              <div className="mr-auth-phone-group">
                <span className="mr-auth-prefix">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(cleanDigits(e.target.value))}
                  placeholder="Enter 10-digit mobile number"
                  aria-label="Mobile Number"
                  className="mr-auth-phone-input"
                />
              </div>

              <div className="mr-auth-emergency-row">
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Emergency Contact"
                  aria-label="Emergency Contact"
                  className="mr-auth-input"
                />
                <input
                  type="tel"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="Emergency Phone"
                  aria-label="Emergency Phone"
                  className="mr-auth-input"
                />
              </div>

              <input
                type="password"
                value={registrationPassword}
                onChange={(e) => setRegistrationPassword(e.target.value)}
                placeholder="Password (min. 6 characters) *"
                aria-label="Password"
                autoComplete="new-password"
                className="mr-auth-input"
              />

              <button type="submit" className="mr-auth-submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating Account..." : "Sign Up & Verify KYC"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
