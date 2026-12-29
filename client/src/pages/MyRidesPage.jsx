/**
 * Customer ride management page with notifications banner (NTF-01..NTF-05),
 * KYC + pre-ride photo gating on Start Ride (RID-01, RID-02), live timers (RID-03),
 * conflict-checked Ride Extensions (RID-04, BR-08), return hub + post-ride photo
 * enforcement on End Ride (RID-05), grace period late fees (5.2), final bill & deposit
 * deductions (RID-06, BR-09), cancellation refund preview, and digital invoices.
 */
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useBooking } from "../context/BookingContext";
import { API_ROOT, notifySessionExpired } from "../utils/apiBase";
import { calculateFinalRideBill } from "../utils/pricing";
import { getTodayLocalDateStr } from "../utils/dateUtils";
import ActiveRideTimer from "../components/ride/ActiveRideTimer";
import BackendRideCard from "../components/ride/BackendRideCard";
import HandoverChecklist from "../components/ride/HandoverChecklist";
import InvoiceModal from "../components/ride/InvoiceModal";

const NOTIF_BADGE = {
  confirmation: { bg: "#dcfce7", color: "#166534", tag: "NTF-01" },
  pickup_reminder: { bg: "#e0f2fe", color: "#075985", tag: "NTF-02" },
  ending_reminder: { bg: "#fef3c7", color: "#92400e", tag: "NTF-03" },
  overdue: { bg: "#fee2e2", color: "#991b1b", tag: "NTF-04" },
  deposit: { bg: "#f3e8ff", color: "#6b21a8", tag: "NTF-05" },
};

const formatBookingDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

export default function MyRidesPage() {
  const location = useLocation();
  const { user, token } = useAuth();
  const {
    hubs,
    rides,
    startRide,
    canExtendRide,
    extendRide,
    markRideOverdue,
    completeRide,
    previewCancellationRefund,
    cancelRide,
    setActiveInvoiceRide,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    notifyEndingSoon,
  } = useBooking();

  const [openChecklistId, setOpenChecklistId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [extendingRideId, setExtendingRideId] = useState(null);
  const [extendHoursChoice, setExtendHoursChoice] = useState(1);
  const [endingRideId, setEndingRideId] = useState(null);
  const [overdueSimMap, setOverdueSimMap] = useState({});
  const [damageSimMap, setDamageSimMap] = useState({});
  const [rideFeedback, setRideFeedback] = useState({});
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const [backendBookingResult, setBackendBookingResult] = useState({
    token: "",
    bookings: null,
    status: "loading",
    message: "",
  });

  useEffect(() => {
    if (!token) return undefined;

    const controller = new AbortController();
    fetch(`${API_ROOT}/bookings/my`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The server returned an invalid booking response.");
        }
        if (response.status === 401) {
          notifySessionExpired();
          throw new Error("Your session has expired. Please log in again.");
        }
        if (!response.ok) {
          throw new Error(data?.message || `Booking request failed (HTTP ${response.status})`);
        }
        if (!Array.isArray(data?.bookings)) {
          throw new Error("The server response did not contain a bookings list.");
        }
        return data.bookings;
      })
      .then((bookings) => {
        if (controller.signal.aborted) return;
        setBackendBookingResult({ token, bookings, status: "ready", message: "" });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setBackendBookingResult({
          token,
          bookings: null,
          status: "fallback",
          message: `${error instanceof Error ? error.message : "Could not load backend bookings."} Showing demo rides instead.`,
        });
      });

    return () => controller.abort();
  }, [token]);

  const hasBackendBookingResult = Boolean(token) && backendBookingResult.token === token;
  const backendBookingStatus = !token
    ? "fallback"
    : hasBackendBookingResult
    ? backendBookingResult.status
    : "loading";
  const backendBookings = hasBackendBookingResult ? backendBookingResult.bookings : null;
  const backendBookingMessage = !token
    ? "Sign in with your backend account to load saved bookings. Showing demo rides for now."
    : hasBackendBookingResult
    ? backendBookingResult.message
    : "";
  const newBookingId = location.state?.newBookingId;
  const visibleNotifications = showAllAlerts ? notifications : notifications.slice(0, 3);
  const usingBackendBookings = backendBookingStatus === "ready";
  const bookingCount = usingBackendBookings ? backendBookings.length : rides.length;
  const upcomingCount = usingBackendBookings
    ? backendBookings.filter((booking) => ["confirmed", "active"].includes(booking.status)).length
    : rides.filter((ride) => ride.status === "Confirmed" || ride.status === "Active").length;
  const totalSpent = usingBackendBookings
    ? backendBookings.reduce((sum, booking) => {
        if (booking.payment?.status !== "paid") return sum;
        return (
          sum +
          Number(booking.payment.rentalAmount || booking.rentalAmount || 0) +
          Number(booking.payment.securityDeposit?.heldAmount || 0) -
          Number(booking.payment.refundedAmount || 0)
        );
      }, 0)
    : rides.reduce((sum, ride) => sum + (ride.totalPaid || 0), 0);

  const setFeedback = (rideId, type, text) => {
    setRideFeedback((prev) => ({ ...prev, [rideId]: { type, text } }));
  };

  const handleStartRide = (rideId) => {
    const res = startRide(rideId, user.kycStatus);
    if (!res.ok) {
      setFeedback(rideId, "error", res.error);
      setOpenChecklistId(rideId);
      return;
    }
    setFeedback(rideId, "success", "Handover verified. Ride is now Active!");
  };

  const handleQuickExtend = (rideId, hrs) => {
    const res = extendRide(rideId, hrs);
    if (!res.ok) {
      setFeedback(rideId, "error", res.error);
      return;
    }
    setFeedback(
      rideId,
      "success",
      `Ride extended by +${hrs}h (₹${res.pricing.totalExtensionPayable} paid).`
    );
    setExtendingRideId(null);
  };

  const handleCompleteRide = (ride) => {
    const overdueMins =
      overdueSimMap[ride.id] != null
        ? Number(overdueSimMap[ride.id])
        : Number(ride.overdueMinutes || 0);
    const damageDed = Number(damageSimMap[ride.id] || 0);

    const res = completeRide(ride.id, {
      returnHubId: ride.returnHubId || ride.hubId,
      overdueMinutes: overdueMins,
      damageDeduction: damageDed,
    });

    if (!res.ok) {
      setFeedback(ride.id, "error", res.error);
      setOpenChecklistId(ride.id);
      return;
    }

    setEndingRideId(null);
    setOpenChecklistId(null);
    setFeedback(
      ride.id,
      "success",
      `Ride completed! Final deposit status: ${res.finalBill.depositStatus} (Refundable: ₹${res.finalBill.depositRefundable}).`
    );
  };

  return (
    <section
      id="rides-summary"
      style={{
        width: "min(1280px, 96%)",
        margin: "2rem auto 3.5rem",
        padding: "0 1.5rem",
        textAlign: "left",
      }}
    >
      <div style={{ marginBottom: "1.4rem" }}>
        <h1
          style={{
            margin: "0 0 0.35rem",
            fontFamily: "var(--heading)",
            fontSize: "clamp(1.6rem, 2.5vw, 1.95rem)",
            fontWeight: "800",
            letterSpacing: "-0.02em",
            color: "#111827",
          }}
        >
          Welcome back, {user?.name || "Rider"}!
        </h1>
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.92rem" }}>
          Manage your bookings, handover checklists, ride extensions, deposit refunds, and invoices.
        </p>
      </div>

          {newBookingId && (
            <div
              style={{
                padding: "2rem 1.5rem",
                borderRadius: "16px",
                backgroundColor: "#ffffff",
                border: "1px solid #bbf7d0",
                boxShadow: "0 12px 28px rgba(22, 163, 74, 0.08)",
                marginBottom: "1.5rem",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "50%",
                  backgroundColor: "#16A34A",
                  color: "#ffffff",
                  fontSize: "1.6rem",
                  fontWeight: "800",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "0.85rem",
                }}
              >
                ✓
              </div>
              <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.55rem", fontWeight: "800", color: "#0f172a" }}>
                Booking Confirmed!
              </h2>
              <p style={{ margin: "0 0 0.9rem", fontSize: "0.92rem", color: "#475569" }}>
                Your two-wheeler is booked successfully. Upload 1+ pre-ride photo in the checklist below before starting.
              </p>
              <div
                style={{
                  display: "inline-block",
                  padding: "0.4rem 0.95rem",
                  borderRadius: "999px",
                  backgroundColor: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  color: "#15803d",
                  fontWeight: "700",
                  fontSize: "0.86rem",
                  marginBottom: "1.1rem",
                }}
              >
                Booking ID: {newBookingId}
              </div>
              <div style={{ display: "flex", justifyContent: "center", gap: "0.65rem", flexWrap: "wrap" }}>
                <a
                  href="#rides-list"
                  style={{
                    textDecoration: "none",
                    padding: "0.55rem 1.1rem",
                    borderRadius: "8px",
                    backgroundColor: "#16A34A",
                    color: "#ffffff",
                    fontWeight: "700",
                    fontSize: "0.86rem",
                  }}
                >
                  View My Bookings
                </a>
                <Link
                  to="/"
                  style={{
                    textDecoration: "none",
                    padding: "0.55rem 1.1rem",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#0f172a",
                    fontWeight: "600",
                    fontSize: "0.86rem",
                  }}
                >
                  Go to Home
                </Link>
              </div>
            </div>
          )}

      {/* Dashboard Summary KPI Cards matching Dashboard UI */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "0.9rem",
          marginBottom: "1.25rem",
        }}
      >
        <div
          style={{
            padding: "1.15rem 1.25rem",
            borderRadius: "14px",
            border: "1px solid #e2e8f0",
            backgroundColor: "#ffffff",
            boxShadow: "0 4px 14px rgba(15, 23, 42, 0.03)",
          }}
        >
          <div style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: "600" }}>Total Bookings</div>
          <div style={{ fontSize: "1.55rem", fontWeight: "800", color: "#111827", marginTop: "0.25rem", fontVariantNumeric: "tabular-nums" }}>
            {bookingCount}
          </div>
        </div>
        <div
          style={{
            padding: "1.15rem 1.25rem",
            borderRadius: "14px",
            border: "1px solid #e2e8f0",
            backgroundColor: "#ffffff",
            boxShadow: "0 4px 14px rgba(15, 23, 42, 0.03)",
          }}
        >
          <div style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: "600" }}>Upcoming &amp; Active</div>
          <div style={{ fontSize: "1.55rem", fontWeight: "800", color: "#16A34A", marginTop: "0.25rem", fontVariantNumeric: "tabular-nums" }}>
            {upcomingCount}
          </div>
        </div>
        <div
          style={{
            padding: "1.15rem 1.25rem",
            borderRadius: "14px",
            border: "1px solid #e2e8f0",
            backgroundColor: "#ffffff",
            boxShadow: "0 4px 14px rgba(15, 23, 42, 0.03)",
          }}
        >
          <div style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: "600" }}>Total Spent</div>
          <div style={{ fontSize: "1.55rem", fontWeight: "800", color: "#111827", marginTop: "0.25rem", fontVariantNumeric: "tabular-nums" }}>
            ₹{totalSpent.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {/* In-App Notifications & Reminders Banner (NTF-01 to NTF-05) */}
      {notifications.length > 0 && (
        <div
          style={{
            padding: "0.95rem 1.1rem",
            borderRadius: "10px",
            border: "1px solid #cbd5e1",
            backgroundColor: "#f8fafc",
            marginBottom: "1.25rem",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.5rem",
              marginBottom: "0.65rem",
            }}
          >
            <strong style={{ fontSize: "0.92rem", color: "#0f172a" }}>
              Ride Alerts & Reminders ({unreadNotificationCount} unread)
            </strong>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              {notifications.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllAlerts((p) => !p)}
                  style={{
                    padding: "0.25rem 0.6rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#334155",
                    fontSize: "0.76rem",
                    cursor: "pointer",
                  }}
                >
                  {showAllAlerts ? "Show Recent" : `View All (${notifications.length})`}
                </button>
              )}
              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  style={{
                    padding: "0.25rem 0.6rem",
                    borderRadius: "6px",
                    border: "1px solid #16A34A",
                    backgroundColor: "#f0fdf4",
                    color: "#15803d",
                    fontSize: "0.76rem",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  Mark All Read
                </button>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
            {visibleNotifications.map((n) => {
              const badge = NOTIF_BADGE[n.type] || NOTIF_BADGE.confirmation;
              return (
                <div
                  key={n.id}
                  onClick={() => markNotificationRead(n.id)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                    padding: "0.55rem 0.75rem",
                    borderRadius: "8px",
                    backgroundColor: n.read ? "#ffffff" : "#f0fdf4",
                    border: `1px solid ${n.read ? "#e2e8f0" : "#bbf7d0"}`,
                    fontSize: "0.82rem",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <span
                      style={{
                        fontSize: "0.7rem",
                        fontWeight: "700",
                        padding: "0.14rem 0.45rem",
                        borderRadius: "999px",
                        backgroundColor: badge.bg,
                        color: badge.color,
                      }}
                    >
                      {badge.tag}
                    </span>
                    <strong style={{ color: "#0f172a" }}>{n.title}:</strong>
                    <span style={{ color: "#475569" }}>{n.message}</span>
                  </div>
                  <span style={{ fontSize: "0.75rem", color: "#64748b" }}>{n.timestamp}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {backendBookingStatus === "loading" && (
        <p role="status" style={{ color: "#475569" }}>Loading your bookings and payment statuses...</p>
      )}
      {backendBookingStatus === "fallback" && backendBookingMessage && (
        <p role="status" style={{ color: "#64748b", fontSize: "0.86rem" }}>{backendBookingMessage}</p>
      )}
      {usingBackendBookings && (
        <div id="rides-list" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {backendBookings.length === 0 ? (
            <p style={{ margin: 0, padding: "1.25rem", borderRadius: "10px", background: "#fff", color: "#64748b" }}>
              No backend bookings yet. Choose a vehicle and complete checkout to see it here.
            </p>
          ) : (
            backendBookings.map((booking) => (
              <BackendRideCard
                key={booking._id}
                booking={booking}
                token={token}
                user={user}
                onOpenInvoice={(targetBooking) => setActiveInvoiceRide(targetBooking)}
                onBookingUpdated={(updatedBooking) => {
                  setBackendBookingResult((prev) => ({
                    ...prev,
                    bookings: Array.isArray(prev.bookings)
                      ? prev.bookings.map((item) =>
                          item._id === updatedBooking._id ? updatedBooking : item
                        )
                      : prev.bookings,
                  }));
                }}
              />
            ))
          )}
        </div>
      )}

      <div
        id={usingBackendBookings ? "demo-rides-list" : "rides-list"}
        style={{
          display: usingBackendBookings || backendBookingStatus === "loading" ? "none" : "flex",
          flexDirection: "column",
          gap: "1rem",
        }}
      >
        {rides.map((ride) => {
          const refundPreview = previewCancellationRefund(ride);
          const isKycVerified = user.kycStatus === "verified";
          const prePhotoCount = ride.preRidePhotos?.length || 0;
          const postPhotoCount = ride.postRidePhotos?.length || 0;
          const canStartRide = isKycVerified && prePhotoCount >= 1;

          const extCheck1h =
            ride.status === "Active" ? canExtendRide(ride.id, 1) : { allowed: false, reason: "" };
          const extCheckSelected =
            ride.status === "Active"
              ? canExtendRide(ride.id, extendHoursChoice)
              : { allowed: false, reason: "" };

          const simOverdueMins =
            overdueSimMap[ride.id] != null
              ? Number(overdueSimMap[ride.id])
              : Number(ride.overdueMinutes || 0);
          const simDamage = Number(damageSimMap[ride.id] || 0);
          const returnBillPreview = calculateFinalRideBill(ride, {
            overdueMinutes: simOverdueMins,
            damageDeduction: simDamage,
          });

          const feedback = rideFeedback[ride.id];

          return (
            <article
              key={ride.id}
              style={{
                padding: "1.25rem",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                backgroundColor: "#ffffff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "1rem",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                    <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#0f172a" }}>
                      {ride.vehicle.name}
                    </h2>
                    <span
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: "700",
                        padding: "0.2rem 0.55rem",
                        borderRadius: "999px",
                        backgroundColor:
                          ride.status === "Overdue"
                            ? "#fee2e2"
                            : ride.status === "Completed"
                            ? "#dcfce7"
                            : ride.status === "Cancelled"
                            ? "#f1f5f9"
                            : "#e0f2fe",
                        color:
                          ride.status === "Overdue"
                            ? "#991b1b"
                            : ride.status === "Completed"
                            ? "#166534"
                            : ride.status === "Cancelled"
                            ? "#475569"
                            : "#075985",
                      }}
                    >
                      {ride.id} • {ride.status}
                    </span>
                    <span
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: "600",
                        padding: "0.2rem 0.55rem",
                        borderRadius: "999px",
                        backgroundColor: "#fef9c3",
                        color: "#854d0e",
                      }}
                    >
                      Deposit: ₹{Number(ride.securityDeposit || 0).toLocaleString("en-IN")} ({ride.depositStatus})
                    </span>
                  </div>

                  <p style={{ margin: "0.35rem 0 0", fontSize: "0.86rem", color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
                    Pickup: {ride.hubName} ({ride.distanceKm} km) • Slot: {ride.pickupDate || getTodayLocalDateStr()}{" "}
                    {ride.pickupTime || "10:00"} ({ride.durationHours}h) • Paid: ₹{Number(ride.totalPaid || 0).toLocaleString("en-IN")}
                    {ride.refundAmount > 0 ? ` • Refundable: ₹${Number(ride.refundAmount).toLocaleString("en-IN")}` : ""}
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
                  <ActiveRideTimer
                    initialSeconds={ride.remainingSeconds}
                    status={ride.status}
                    canExtend={extCheck1h.allowed}
                    extendBlockedReason={extCheck1h.reason}
                    onExtend={(hrs) => handleQuickExtend(ride.id, hrs)}
                    onEndingSoon={(minsLeft) => notifyEndingSoon(ride.id, minsLeft)}
                  />

                  {ride.status === "Confirmed" && (
                    <>
                      <button
                        type="button"
                        disabled={!canStartRide}
                        title={
                          !isKycVerified
                            ? "Verify KYC first (RID-01)"
                            : prePhotoCount < 1
                            ? "Upload 1+ pre-ride photo in checklist (RID-02)"
                            : "Start ride"
                        }
                        onClick={() => handleStartRide(ride.id)}
                        style={{
                          padding: "0.45rem 0.85rem",
                          borderRadius: "6px",
                          border: "none",
                          backgroundColor: canStartRide ? "#16A34A" : "#cbd5e1",
                          color: canStartRide ? "#ffffff" : "#475569",
                          fontWeight: "600",
                          cursor: canStartRide ? "pointer" : "not-allowed",
                          fontSize: "0.84rem",
                        }}
                      >
                        Start Ride
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmCancelId((prev) => (prev === ride.id ? null : ride.id))
                        }
                        style={{
                          padding: "0.45rem 0.8rem",
                          borderRadius: "6px",
                          border: "1px solid #fecaca",
                          backgroundColor: "#fff5f5",
                          color: "#b91c1c",
                          fontWeight: "600",
                          cursor: "pointer",
                          fontSize: "0.84rem",
                        }}
                      >
                        Cancel Ride
                      </button>
                    </>
                  )}

                  {(ride.status === "Active" || ride.status === "Overdue") && (
                    <>
                      {ride.status === "Active" && (
                        <button
                          type="button"
                          onClick={() =>
                            setExtendingRideId((prev) => (prev === ride.id ? null : ride.id))
                          }
                          style={{
                            padding: "0.45rem 0.8rem",
                            borderRadius: "6px",
                            border: "1px solid #16A34A",
                            backgroundColor: "#f0fdf4",
                            color: "#15803d",
                            fontWeight: "600",
                            cursor: "pointer",
                            fontSize: "0.84rem",
                          }}
                        >
                          Extend Ride
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEndingRideId((prev) => (prev === ride.id ? null : ride.id));
                          setOpenChecklistId(ride.id);
                        }}
                        style={{
                          padding: "0.45rem 0.85rem",
                          borderRadius: "6px",
                          border: "none",
                          backgroundColor: "#0f172a",
                          color: "#ffffff",
                          fontWeight: "600",
                          cursor: "pointer",
                          fontSize: "0.84rem",
                        }}
                      >
                        End Ride
                      </button>

                      {ride.status === "Active" && (
                        <button
                          type="button"
                          onClick={() => markRideOverdue(ride.id, 25)}
                          style={{
                            padding: "0.42rem 0.75rem",
                            borderRadius: "6px",
                            border: "1px solid #fca5a5",
                            backgroundColor: "#ffffff",
                            color: "#b91c1c",
                            fontSize: "0.82rem",
                            cursor: "pointer",
                          }}
                        >
                          Simulate Overdue
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setOpenChecklistId((prev) => (prev === ride.id ? null : ride.id))
                    }
                    style={{
                      padding: "0.45rem 0.8rem",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: "#f8fafc",
                      color: "#334155",
                      fontWeight: "500",
                      cursor: "pointer",
                      fontSize: "0.84rem",
                    }}
                  >
                    {openChecklistId === ride.id ? "Hide Checklist" : "Checklist & Photos"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveInvoiceRide(ride)}
                    style={{
                      padding: "0.45rem 0.8rem",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: "#ffffff",
                      color: "#0f172a",
                      fontWeight: "600",
                      cursor: "pointer",
                      fontSize: "0.84rem",
                    }}
                  >
                    Invoice
                  </button>
                </div>
              </div>

              {/* Start Ride Gate Status (RID-01, RID-02) */}
              {ride.status === "Confirmed" && (
                <div
                  style={{
                    marginTop: "0.75rem",
                    padding: "0.6rem 0.85rem",
                    borderRadius: "8px",
                    backgroundColor: canStartRide ? "#f0fdf4" : "#fffbeb",
                    border: `1px solid ${canStartRide ? "#bbf7d0" : "#fde68a"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                    fontSize: "0.81rem",
                  }}
                >
                  <div style={{ display: "flex", gap: "0.85rem", flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ color: isKycVerified ? "#15803d" : "#b91c1c", fontWeight: "600" }}>
                      {isKycVerified ? "✓ KYC Verified (RID-01)" : "✗ KYC Required (RID-01)"}
                    </span>
                    <span style={{ color: prePhotoCount >= 1 ? "#15803d" : "#b45309", fontWeight: "600" }}>
                      {prePhotoCount >= 1
                        ? `✓ ${prePhotoCount} Pre-Ride Photo(s) Uploaded (RID-02)`
                        : "✗ Upload 1+ Pre-Ride Photo in Checklist (RID-02)"}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    {!isKycVerified && (
                      <Link to="/account" style={{ color: "#16A34A", fontWeight: "700", textDecoration: "none" }}>
                        Verify KYC →
                      </Link>
                    )}
                    {prePhotoCount < 1 && (
                      <button
                        type="button"
                        onClick={() => setOpenChecklistId(ride.id)}
                        style={{
                          padding: "0.22rem 0.55rem",
                          borderRadius: "6px",
                          border: "1px solid #16A34A",
                          backgroundColor: "#ffffff",
                          color: "#15803d",
                          fontWeight: "600",
                          fontSize: "0.78rem",
                          cursor: "pointer",
                        }}
                      >
                        Upload Pre-Ride Photo
                      </button>
                    )}
                  </div>
                </div>
              )}

              {feedback && (
                <div
                  style={{
                    marginTop: "0.75rem",
                    padding: "0.6rem 0.85rem",
                    borderRadius: "6px",
                    backgroundColor: feedback.type === "error" ? "#fef2f2" : "#f0fdf4",
                    border: `1px solid ${feedback.type === "error" ? "#fecaca" : "#bbf7d0"}`,
                    color: feedback.type === "error" ? "#991b1b" : "#166534",
                    fontSize: "0.83rem",
                    fontWeight: "600",
                  }}
                >
                  {feedback.text}
                </div>
              )}

              {/* Extend Ride Panel (RID-04, BR-08, Section 5.2) */}
              {extendingRideId === ride.id && ride.status === "Active" && (
                <div
                  style={{
                    marginTop: "0.9rem",
                    padding: "0.9rem 1rem",
                    borderRadius: "8px",
                    backgroundColor: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.65rem",
                    fontSize: "0.85rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                    <strong style={{ color: "#0f172a" }}>Extend Active Ride (RID-04, BR-08)</strong>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      {[1, 2, 3, 4].map((hrs) => (
                        <button
                          key={hrs}
                          type="button"
                          onClick={() => setExtendHoursChoice(hrs)}
                          style={{
                            padding: "0.3rem 0.6rem",
                            borderRadius: "6px",
                            border: "1px solid #16A34A",
                            backgroundColor: extendHoursChoice === hrs ? "#16A34A" : "#ffffff",
                            color: extendHoursChoice === hrs ? "#ffffff" : "#15803d",
                            fontWeight: "600",
                            fontSize: "0.8rem",
                            cursor: "pointer",
                          }}
                        >
                          +{hrs}h
                        </button>
                      ))}
                    </div>
                  </div>

                  {extCheckSelected.allowed ? (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                      <span style={{ color: "#334155" }}>
                        Slot free! Extension cost (+{extendHoursChoice}h):{" "}
                        <strong>₹{extCheckSelected.pricing.totalExtensionPayable}</strong> (incl. GST)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuickExtend(ride.id, extendHoursChoice)}
                        style={{
                          padding: "0.42rem 0.85rem",
                          borderRadius: "6px",
                          border: "none",
                          backgroundColor: "#16A34A",
                          color: "#ffffff",
                          fontWeight: "600",
                          cursor: "pointer",
                          fontSize: "0.82rem",
                        }}
                      >
                        Pay & Extend +{extendHoursChoice}h
                      </button>
                    </div>
                  ) : (
                    <div style={{ color: "#991b1b", fontWeight: "600" }}>
                      {extCheckSelected.reason}. Please return vehicle by scheduled end time.
                    </div>
                  )}
                </div>
              )}

              {/* End Ride & Final Bill Settlement Panel (RID-05, RID-06, BR-09) */}
              {endingRideId === ride.id && (ride.status === "Active" || ride.status === "Overdue") && (
                <div
                  style={{
                    marginTop: "0.9rem",
                    padding: "1rem",
                    borderRadius: "8px",
                    backgroundColor: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.75rem",
                    fontSize: "0.85rem",
                  }}
                >
                  <strong style={{ color: "#0f172a", fontSize: "0.95rem" }}>
                    Complete Return & Final Bill Settlement (RID-05, RID-06)
                  </strong>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "0.75rem" }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", color: "#334155" }}>
                      Return Hub
                      <input
                        type="text"
                        readOnly
                        value={
                          hubs.find((h) => h.id === (ride.returnHubId || ride.hubId))?.name ||
                          ride.returnHubName ||
                          ride.hubName
                        }
                        style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1", backgroundColor: "#e2e8f0" }}
                      />
                    </label>

                    <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", color: "#334155" }}>
                      Overdue Minutes (15m grace)
                      <input
                        type="number"
                        min="0"
                        max="600"
                        value={simOverdueMins}
                        onChange={(e) =>
                          setOverdueSimMap((p) => ({ ...p, [ride.id]: Math.max(0, Number(e.target.value) || 0) }))
                        }
                        style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                      />
                    </label>

                    <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", color: "#334155" }}>
                      Inspection Deduction (₹)
                      <input
                        type="number"
                        min="0"
                        step="50"
                        value={simDamage}
                        onChange={(e) =>
                          setDamageSimMap((p) => ({ ...p, [ride.id]: Math.max(0, Number(e.target.value) || 0) }))
                        }
                        style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                      />
                    </label>
                  </div>

                  <div
                    style={{
                      padding: "0.7rem 0.85rem",
                      borderRadius: "6px",
                      backgroundColor: "#ffffff",
                      border: "1px solid #e2e8f0",
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                      gap: "0.5rem",
                      fontSize: "0.82rem",
                    }}
                  >
                    <div>
                      Grace / Late Fee:{" "}
                      <strong style={{ color: returnBillPreview.lateFee > 0 ? "#b91c1c" : "#15803d" }}>
                        ₹{returnBillPreview.lateFee}
                        {returnBillPreview.lateBreakdown.withinGracePeriod ? " (Within 15m Grace)" : ""}
                      </strong>
                    </div>
                    <div>
                      Deposit Deducted: <strong>₹{returnBillPreview.depositDeducted}</strong>
                    </div>
                    <div>
                      Refundable Deposit:{" "}
                      <strong style={{ color: "#16A34A" }}>₹{returnBillPreview.depositRefundable}</strong>
                    </div>
                    <div>
                      Post-Ride Photos:{" "}
                      <strong style={{ color: postPhotoCount >= 1 ? "#15803d" : "#b91c1c" }}>
                        {postPhotoCount} / 1+ req
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                    <span style={{ fontSize: "0.8rem", color: postPhotoCount >= 1 ? "#15803d" : "#b45309", fontWeight: "600" }}>
                      {postPhotoCount >= 1
                        ? "Return hub & post-ride photo verified."
                        : "Select return hub & upload at least 1 post-ride photo in checklist below."}
                    </span>

                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        type="button"
                        disabled={postPhotoCount < 1}
                        onClick={() => handleCompleteRide(ride)}
                        style={{
                          padding: "0.48rem 0.9rem",
                          borderRadius: "6px",
                          border: "none",
                          backgroundColor: postPhotoCount >= 1 ? "#16A34A" : "#cbd5e1",
                          color: postPhotoCount >= 1 ? "#ffffff" : "#475569",
                          fontWeight: "600",
                          cursor: postPhotoCount >= 1 ? "pointer" : "not-allowed",
                          fontSize: "0.84rem",
                        }}
                      >
                        Confirm Return & Finalize Bill
                      </button>
                      <button
                        type="button"
                        onClick={() => setEndingRideId(null)}
                        style={{
                          padding: "0.48rem 0.75rem",
                          borderRadius: "6px",
                          border: "1px solid #cbd5e1",
                          backgroundColor: "#ffffff",
                          color: "#334155",
                          cursor: "pointer",
                          fontSize: "0.82rem",
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Completed Ride Final Bill Summary (RID-06, BR-09) */}
              {ride.status === "Completed" && (
                <div
                  style={{
                    marginTop: "0.85rem",
                    padding: "0.75rem 0.95rem",
                    borderRadius: "8px",
                    backgroundColor: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    fontSize: "0.82rem",
                    color: "#14532d",
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.6rem",
                  }}
                >
                  <span>
                    <strong>Returned at:</strong> {ride.returnHubName || ride.hubName}
                  </span>
                  <span>
                    <strong>Extensions:</strong> ₹{ride.extensionCharges || 0} •{" "}
                    <strong>Late Fee:</strong> ₹{ride.lateFee || 0} •{" "}
                    <strong>Deductions:</strong> ₹{ride.damageDeduction || 0}
                  </span>
                  <span>
                    <strong>Deposit {ride.depositStatus}:</strong> ₹{ride.refundAmount} refundable
                  </span>
                </div>
              )}

              {confirmCancelId === ride.id && ride.status === "Confirmed" && (
                <div
                  style={{
                    marginTop: "0.9rem",
                    padding: "0.85rem 1rem",
                    borderRadius: "8px",
                    backgroundColor: "#fffbeb",
                    border: "1px solid #fde68a",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    fontSize: "0.85rem",
                  }}
                >
                  <div>
                    <strong>Cancellation Refund Preview:</strong> Cancellation fee ₹
                    {refundPreview.penalty} • Estimated Refund:{" "}
                    <strong style={{ color: "#15803d" }}>₹{refundPreview.refundableTotal}</strong>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      type="button"
                      onClick={() => {
                        cancelRide(ride.id);
                        setConfirmCancelId(null);
                      }}
                      style={{
                        padding: "0.4rem 0.8rem",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: "#b91c1c",
                        color: "#ffffff",
                        fontWeight: "600",
                        cursor: "pointer",
                        fontSize: "0.82rem",
                      }}
                    >
                      Confirm Cancellation
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancelId(null)}
                      style={{
                        padding: "0.4rem 0.75rem",
                        borderRadius: "6px",
                        border: "1px solid #cbd5e1",
                        backgroundColor: "#ffffff",
                        color: "#334155",
                        cursor: "pointer",
                        fontSize: "0.82rem",
                      }}
                    >
                      Keep Ride
                    </button>
                  </div>
                </div>
              )}

              {openChecklistId === ride.id && (
                <HandoverChecklist
                  rideId={ride.id}
                  mode={ride.status === "Active" || ride.status === "Overdue" ? "Return" : "Pickup"}
                />
              )}
            </article>
          );
        })}
      </div>

      <InvoiceModal />
    </section>
  );
}
