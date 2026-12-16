/**
- Displays user KYC verification state and readiness for checkout and ride start.
 */
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function KycStatusBanner() {
  const { user } = useAuth();
  const status = user?.kycStatus || "pending";
  const isVerified = status === "verified";
  const isBlocked = status === "blocked";
  const isRejected = status === "rejected";

  return (
    <div
      style={{
        padding: "1rem 1.15rem",
        borderRadius: "8px",
        border: `1px solid ${
          isVerified ? "#bbf7d0" : isBlocked || isRejected ? "#fecaca" : "#fde68a"
        }`,
        backgroundColor: isVerified
          ? "#f0fdf4"
          : isBlocked || isRejected
          ? "#fef2f2"
          : "#fffbeb",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.75rem",
      }}
    >
      <div>
        <strong
          style={{
            color: isVerified ? "#166534" : isBlocked || isRejected ? "#991b1b" : "#92400e",
            fontSize: "0.92rem",
          }}
        >
          KYC Status: {status.toUpperCase()}
        </strong>
        <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "#475569" }}>
          Licence: {user?.drivingLicenceNo || "Not provided"} —{" "}
          {isVerified
            ? "One-time KYC verified. Ready for hub pickup, checkout, and ride start."
            : isBlocked
            ? "Account blocked by Admin. Contact Support Team to unblock."
            : isRejected
            ? `KYC rejected (${user?.kycNote || "re-submit documents in Account & KYC"}).`
            : "Complete one-time KYC in Account & KYC before pickup. Checkout can continue for payment testing."}
        </p>
      </div>

      {!isVerified && !isBlocked && (
        <Link
          to="/account"
          style={{
            textDecoration: "none",
            padding: "0.45rem 0.85rem",
            borderRadius: "6px",
            backgroundColor: "#16A34A",
            color: "#ffffff",
            fontWeight: "600",
            fontSize: "0.82rem",
            whiteSpace: "nowrap",
          }}
        >
          {isRejected ? "Update KYC" : "Go to Account & KYC"}
        </Link>
      )}
    </div>
  );
}