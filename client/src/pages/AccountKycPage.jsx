/**
 * Dedicated page for Sign In, Registration, Profile, Emergency Contact, and KYC verification.
 */
import AuthKycPanel from "../components/auth/AuthKycPanel";

export default function AccountKycPage() {
  return (
    <section
      style={{
        maxWidth: "1050px",
        margin: "2rem auto",
        padding: "0 2rem",
        textAlign: "left",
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