/**
 * Displays user KYC verification state and readiness for checkout and ride start.
 */
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const STATUS_MAP = {
  verified: {
    label: "VERIFIED",
    bg: "#f0fdf4",
    border: "#86efac",
    text: "#166534",
    msg: "One-time KYC verified. Ready for hub pickup, checkout, and ride start.",
  },
  pending: {
    label: "PENDING REVIEW",
    bg: "#fffbeb",
    border: "#fde68a",
    text: "#92400e",
    msg: "Your Driving Licence is under review. You can complete checkout now; approval is required before pickup.",
  },
  not_submitted: {
    label: "NOT SUBMITTED",
    bg: "#fffbeb",
    border: "#fde68a",
    text: "#92400e",
    msg: "Complete your one-time Driving Licence KYC before pickup. Your selected bike and slot are preserved.",
  },
  rejected: {
    label: "REJECTED",
    bg: "#fef2f2",
    border: "#fecaca",
    text: "#991b1b",
    msg: "Your KYC was rejected. Please re-upload a clear Driving Licence to continue.",
  },
  blocked: {
    label: "BLOCKED",
    bg: "#fef2f2",
    border: "#fecaca",
    text: "#991b1b",
    msg: "Account blocked by Admin. Contact Support Team to unblock.",
  },
};

export default function KycStatusBanner() {
  const { user, isCustomerLoggedIn, refreshCustomerProfile } = useAuth();
  const location = useLocation();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (isCustomerLoggedIn && typeof refreshCustomerProfile === "function") {
      refreshCustomerProfile();
    }
  }, [isCustomerLoggedIn, refreshCustomerProfile]);

  const rawStatus = user?.kycStatus || "pending";
  const hasSubmittedDl = Boolean(user?.drivingLicenceNo || user?.drivingLicenseNumber);
  const statusKey =
    rawStatus === "pending" && !hasSubmittedDl ? "not_submitted" : rawStatus;
  const ui = STATUS_MAP[statusKey] || STATUS_MAP.pending;
  const rejectionReason = rawStatus === "rejected" ? user?.kycNote || user?.kycRejectionReason : "";

  const handleRefresh = async () => {
    if (!refreshCustomerProfile || refreshing) return;
    setRefreshing(true);
    await refreshCustomerProfile();
    setRefreshing(false);
  };

  return (
    <div
      style={{
        padding: "1rem 1.15rem",
        borderRadius: "10px",
        border: `1px solid ${ui.border}`,
        backgroundColor: ui.bg,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.75rem",
      }}
    >
      <div>
        <strong style={{ color: ui.text, fontSize: "0.92rem" }}>
          KYC Status: {ui.label}
        </strong>
        <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "#475569" }}>
          Licence: {user?.drivingLicenceNo || user?.drivingLicenseNumber || "Not provided"} —{" "}
          {ui.msg}
          {rejectionReason ? ` Reason: ${rejectionReason}` : ""}
        </p>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
        {isCustomerLoggedIn && rawStatus !== "verified" && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            style={{
              padding: "0.42rem 0.75rem",
              borderRadius: "8px",
              border: `1px solid ${ui.border}`,
              backgroundColor: "#ffffff",
              color: ui.text,
              fontWeight: "700",
              fontSize: "0.78rem",
              cursor: refreshing ? "wait" : "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {refreshing ? "Checking..." : "Refresh Status"}
          </button>
        )}

        {rawStatus !== "verified" && rawStatus !== "blocked" && (
          <Link
            to="/account"
            state={{ from: location }}
            style={{
              textDecoration: "none",
              padding: "0.45rem 0.85rem",
              borderRadius: "8px",
              backgroundColor: "#16A34A",
              color: "#ffffff",
              fontWeight: "700",
              fontSize: "0.82rem",
              whiteSpace: "nowrap",
            }}
          >
            {rawStatus === "rejected"
              ? "Re-upload KYC"
              : hasSubmittedDl
              ? "View / Update KYC"
              : "Complete KYC"}
          </Link>
        )}
      </div>
    </div>
  );
}
