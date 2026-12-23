/**
 * Dedicated page for Sign In, Registration, Profile, Emergency Contact, and KYC verification.
 */
import AuthKycPanel from "../components/auth/AuthKycPanel";

export default function AccountKycPage() {
  return (
    <section
      style={{
        width: "min(1440px, 96%)",
        margin: "2rem auto 3rem",
        padding: "0 1.5rem",
        textAlign: "left",
        boxSizing: "border-box",
      }}
    >
      <h1 style={{ margin: "0 0 0.4rem", fontSize: "1.75rem", color: "#0f172a" }}>
        Account & KYC
      </h1>
      <p style={{ margin: "0 0 1.5rem", color: "#64748b", fontSize: "0.92rem" }}>
        Sign in with OTP, register a new account, update emergency contacts, and complete KYC verification.
      </p>

      <AuthKycPanel />
    </section>
  );
}