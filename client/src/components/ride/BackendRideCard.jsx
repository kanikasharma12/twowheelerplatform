import { useEffect, useState } from "react";
import { API_ROOT, notifySessionExpired } from "../../utils/apiBase";
import { toLocalDatetimeInputStr } from "../../utils/dateUtils";

const CHECKLIST_ITEMS = [
  "Helmet strap & visor checked",
  "Brakes, horn & lights working",
  "Tyres & mirrors inspected",
  "Fuel / battery level verified",
];

function formatDate(value) {
  if (!value) return "Not available";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "Not available"
    : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function toDatetimeLocalValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function BackendRideCard({
  booking,
  token,
  user,
  onBookingUpdated,
  onOpenInvoice,
}) {
  const payment = booking.payment;
  const paymentStatus = payment?.status || "pending";
  const paymentStatusLabel =
    { paid: "Paid", pending: "Pending", failed: "Failed", refunded: "Refunded" }[paymentStatus] ||
    "Pending";
  const canShowInvoice =
    paymentStatus === "paid" || ["confirmed", "active", "completed"].includes(booking.status);
  const canUseRideActions = ["confirmed", "active"].includes(booking.status);
  const canCancelBooking = ["pending_payment", "confirmed"].includes(booking.status);

  const savedChecklist = booking.preRideChecklist;
  const savedExt = booking.extensionRequest;
  const depositRefund = booking.depositRefund || {
    status: payment?.securityDeposit?.status === "settled" ? "refunded" : "held",
    amount: payment?.securityDeposit?.heldAmount ?? booking.securityDepositAmount ?? 0,
  };

  const [showChecklist, setShowChecklist] = useState(false);
  const [selectedItems, setSelectedItems] = useState(() => savedChecklist?.items || []);
  const [photos, setPhotos] = useState(() => savedChecklist?.photos || []);
  const [notes, setNotes] = useState(() => savedChecklist?.notes || "");
  const [checklistSaving, setChecklistSaving] = useState(false);

  const minExtendMs = (() => {
    const dropMs = new Date(booking.dropAt || 0).getTime();
    const baseMs = Number.isNaN(dropMs) ? Date.now() : Math.max(Date.now(), dropMs);
    return baseMs + 60 * 1000;
  })();
  const minExtensionStr = toLocalDatetimeInputStr(new Date(minExtendMs));

  const [showExtend, setShowExtend] = useState(false);
  const [requestedDropAt, setRequestedDropAt] = useState(() =>
    toLocalDatetimeInputStr(new Date(minExtendMs + 2 * 60 * 60 * 1000))
  );
  useEffect(() => {
    setRequestedDropAt(toLocalDatetimeInputStr(new Date(minExtendMs + 2 * 60 * 60 * 1000)));
  }, [booking.dropAt, minExtendMs]);
  const [extendSaving, setExtendSaving] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const toggleChecklistItem = (item) => {
    setSelectedItems((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handlePhotoUpload = (event) => {
    const files = Array.from(event.target.files || []);
    files.forEach((file) => {
      if (file.size > 2 * 1024 * 1024) {
        setFeedback({ type: "error", text: `${file.name} exceeds 2 MB limit.` });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result) {
          setPhotos((prev) => [...prev, String(reader.result)]);
        }
      };
      reader.readAsDataURL(file);
    });
    event.target.value = "";
  };

  const handleChecklistSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    setChecklistSaving(true);
    try {
      const response = await fetch(`${API_ROOT}/bookings/${booking._id}/pre-ride-checklist`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items: selectedItems, photos, notes }),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 401) {
        notifySessionExpired();
        throw new Error("Your session has expired. Please log in again.");
      }
      if (!response.ok) {
        throw new Error(data?.message || `Failed to save checklist (HTTP ${response.status})`);
      }
      onBookingUpdated(data.booking);
      setShowChecklist(false);
      setFeedback({ type: "success", text: "Pre-ride inspection checklist saved." });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "Could not save checklist." });
    } finally {
      setChecklistSaving(false);
    }
  };

  const estimatedExtraHours = (() => {
    const next = new Date(requestedDropAt);
    const curr = new Date(booking.dropAt);
    if (
      Number.isNaN(next.getTime()) ||
      Number.isNaN(curr.getTime()) ||
      next.getTime() < minExtendMs ||
      next <= curr
    ) {
      return 0;
    }
    return Math.max(1, Math.ceil((next.getTime() - curr.getTime()) / (1000 * 60 * 60)));
  })();
  const hourlyRate = Number(booking.vehicle?.pricing?.hourly || 50);
  const estimatedExtraCost = Math.round(estimatedExtraHours * hourlyRate);

  const handleExtendSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    const nextMs = new Date(requestedDropAt).getTime();
    if (Number.isNaN(nextMs) || nextMs < minExtendMs) {
      setFeedback({
        type: "error",
        text: "New return date/time must be after the current return time and not in the past.",
      });
      return;
    }
    setExtendSaving(true);
    try {
      const response = await fetch(`${API_ROOT}/bookings/${booking._id}/extend`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ requestedDropAt: new Date(requestedDropAt).toISOString() }),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 401) {
        notifySessionExpired();
        throw new Error("Your session has expired. Please log in again.");
      }
      if (!response.ok) {
        throw new Error(data?.message || `Failed to request extension (HTTP ${response.status})`);
      }
      onBookingUpdated(data.booking);
      setShowExtend(false);
      setFeedback({ type: "success", text: "Ride extension request submitted for admin approval." });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "Could not submit extension." });
    } finally {
      setExtendSaving(false);
    }
  };

  const handleCancelBooking = async () => {
    if (cancelling) return;
    setFeedback({ type: "", text: "" });
    setCancelling(true);
    try {
      const response = await fetch(`${API_ROOT}/bookings/${booking._id}/cancel`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.status === 401) {
        notifySessionExpired();
        throw new Error("Your session has expired. Please log in again.");
      }
      if (!response.ok) {
        throw new Error(data?.message || `Failed to cancel booking (HTTP ${response.status})`);
      }
      onBookingUpdated(data.booking);
      setConfirmingCancel(false);
      setFeedback({ type: "success", text: "Booking cancelled successfully." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not cancel booking.",
      });
    } finally {
      setCancelling(false);
    }
  };

  const depositTone =
    depositRefund.status === "refunded"
      ? { bg: "#dcfce7", color: "#15803d" }
      : depositRefund.status === "processing"
      ? { bg: "#dbeafe", color: "#1d4ed8" }
      : { bg: "#fef3c7", color: "#92400e" };

  return (
    <article
      style={{
        padding: "1.25rem",
        borderRadius: "12px",
        border: "1px solid #e2e8f0",
        backgroundColor: "#ffffff",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#0f172a" }}>
            {booking.vehicle?.name || "Vehicle details unavailable"}
          </h2>
          <p style={{ margin: "0.25rem 0 0", color: "#64748b", fontSize: "0.82rem" }}>
            {booking.vehicle?.registrationNumber ? `${booking.vehicle.registrationNumber} · ` : ""}
            Ref: <span style={{ fontFamily: "monospace" }}>{booking._id}</span> ·{" "}
            <strong style={{ textTransform: "capitalize", color: "#0f172a" }}>
              {String(booking.status || "unknown").replace(/_/g, " ")}
            </strong>
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", alignItems: "center" }}>
          <span
            style={{
              padding: "0.25rem 0.65rem",
              borderRadius: "999px",
              background: paymentStatus === "paid" ? "#dcfce7" : "#fef3c7",
              color: paymentStatus === "paid" ? "#166534" : "#92400e",
              fontSize: "0.76rem",
              fontWeight: "700",
            }}
          >
            Payment: {paymentStatusLabel}
          </span>
          <span
            style={{
              padding: "0.25rem 0.65rem",
              borderRadius: "999px",
              background: depositTone.bg,
              color: depositTone.color,
              fontSize: "0.76rem",
              fontWeight: "700",
              textTransform: "capitalize",
            }}
          >
            Deposit: {depositRefund.status}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "0.6rem", marginTop: "0.9rem", color: "#475569", fontSize: "0.84rem" }}>
        <div><strong>Pickup:</strong> {formatDate(booking.pickupAt)}</div>
        <div><strong>Return:</strong> {formatDate(booking.dropAt)}</div>
        <div><strong>Hub:</strong> {booking.hub || "Not available"}</div>
        <div><strong>Rental:</strong> ₹{Number(payment?.rentalAmount ?? booking.rentalAmount ?? 0).toLocaleString("en-IN")}</div>
        <div>
          <strong>Deposit:</strong> ₹{Number(depositRefund.amount || booking.securityDepositAmount || 0).toLocaleString("en-IN")}
          {depositRefund.updatedAt ? ` (Updated ${formatDate(depositRefund.updatedAt)})` : ""}
        </div>
      </div>

      {/* Saved Pre-Ride Checklist & Extension Badges */}
      {(savedChecklist?.submittedAt || (savedExt && savedExt.status !== "none")) && (
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.75rem", fontSize: "0.78rem" }}>
          {savedChecklist?.submittedAt && (
            <span style={{ padding: "0.3rem 0.6rem", borderRadius: "6px", background: "#f0fdf4", color: "#15803d", border: "1px solid #bbf7d0", fontWeight: "600" }}>
              ✓ Pre-Ride Checklist ({savedChecklist.items?.length || 0} items, {savedChecklist.photos?.length || 0} photos)
            </span>
          )}
          {savedExt && savedExt.status !== "none" && (
            <span
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                background: savedExt.status === "approved" ? "#dcfce7" : savedExt.status === "rejected" ? "#fee2e2" : "#fef3c7",
                color: savedExt.status === "approved" ? "#15803d" : savedExt.status === "rejected" ? "#b91c1c" : "#92400e",
                fontWeight: "600",
                textTransform: "capitalize",
              }}
            >
              Extension {savedExt.status}: +{savedExt.extraHours}h (₹{savedExt.extraCost}) → {formatDate(savedExt.requestedDropAt)}
            </span>
          )}
        </div>
      )}

      {feedback.text && (
        <div
          role="status"
          style={{
            marginTop: "0.75rem",
            padding: "0.55rem 0.75rem",
            borderRadius: "8px",
            fontSize: "0.82rem",
            fontWeight: "600",
            background: feedback.type === "error" ? "#fef2f2" : "#ecfdf5",
            color: feedback.type === "error" ? "#b91c1c" : "#15803d",
            border: `1px solid ${feedback.type === "error" ? "#fecaca" : "#bbf7d0"}`,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.95rem" }}>
        {canShowInvoice && (
          <button
            type="button"
            onClick={() => onOpenInvoice({ ...booking, customer: user })}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "8px",
              border: "none",
              backgroundColor: "#16A34A",
              color: "#ffffff",
              fontWeight: "700",
              fontSize: "0.82rem",
              cursor: "pointer",
            }}
          >
            View / Download Invoice
          </button>
        )}
        {canUseRideActions && (
          <button
            type="button"
            onClick={() => {
              setShowChecklist((p) => !p);
              setShowExtend(false);
            }}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              color: "#0f172a",
              fontWeight: "600",
              fontSize: "0.82rem",
              cursor: "pointer",
            }}
          >
            {showChecklist ? "Close Checklist" : savedChecklist?.submittedAt ? "Update Pre-Ride Checklist" : "Pre-Ride Checklist"}
          </button>
        )}
        {canUseRideActions && (
          <button
            type="button"
            onClick={() => {
              setShowExtend((p) => !p);
              setShowChecklist(false);
            }}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              color: "#0f172a",
              fontWeight: "600",
              fontSize: "0.82rem",
              cursor: "pointer",
            }}
          >
            {showExtend ? "Cancel Extension" : "Request Extension"}
          </button>
        )}
        {canCancelBooking && !confirmingCancel && (
          <button
            type="button"
            onClick={() => setConfirmingCancel(true)}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "8px",
              border: "1px solid #fecaca",
              backgroundColor: "#fef2f2",
              color: "#b91c1c",
              fontWeight: "600",
              fontSize: "0.82rem",
              cursor: "pointer",
            }}
          >
            Cancel Booking
          </button>
        )}
        {canCancelBooking && confirmingCancel && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelBooking}
              style={{
                padding: "0.45rem 0.85rem",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#dc2626",
                color: "#ffffff",
                fontWeight: "700",
                fontSize: "0.82rem",
                cursor: cancelling ? "wait" : "pointer",
              }}
            >
              {cancelling ? "Cancelling..." : "Confirm Cancel"}
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setConfirmingCancel(false)}
              style={{
                padding: "0.45rem 0.75rem",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                backgroundColor: "#ffffff",
                color: "#475569",
                fontWeight: "600",
                fontSize: "0.82rem",
                cursor: "pointer",
              }}
            >
              Keep Ride
            </button>
          </div>
        )}
      </div>

      {/* Pre-Ride Checklist Form */}
      {showChecklist && (
        <form
          onSubmit={handleChecklistSubmit}
          style={{
            marginTop: "0.9rem",
            padding: "0.95rem",
            borderRadius: "10px",
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>Pre-Ride Inspection Checklist</strong>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "0.4rem" }}>
            {CHECKLIST_ITEMS.map((item) => (
              <label key={item} style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.82rem", color: "#334155" }}>
                <input
                  type="checkbox"
                  checked={selectedItems.includes(item)}
                  onChange={() => toggleChecklistItem(item)}
                />
                {item}
              </label>
            ))}
          </div>
          <label style={{ fontSize: "0.82rem", color: "#334155", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
            <span>Upload Inspection Photos ({photos.length} attached)</span>
            <input type="file" accept="image/*" multiple onChange={handlePhotoUpload} />
          </label>
          {photos.length > 0 && (
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {photos.map((src, idx) => (
                <div key={idx} style={{ position: "relative", display: "inline-block" }}>
                  <img
                    src={src}
                    alt={`Inspection ${idx + 1}`}
                    style={{ width: "68px", height: "48px", objectFit: "cover", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                  />
                  <button
                    type="button"
                    aria-label={`Remove inspection photo ${idx + 1}`}
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    style={{
                      position: "absolute",
                      top: "-6px",
                      right: "-6px",
                      width: "18px",
                      height: "18px",
                      borderRadius: "999px",
                      border: "none",
                      background: "#0f172a",
                      color: "#ffffff",
                      fontSize: "11px",
                      lineHeight: 1,
                      cursor: "pointer",
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes (e.g. minor scratch on left mirror)"
            style={{ padding: "0.5rem 0.65rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              disabled={checklistSaving}
              style={{
                padding: "0.45rem 0.95rem",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#16A34A",
                color: "#ffffff",
                fontWeight: "700",
                fontSize: "0.82rem",
                cursor: checklistSaving ? "not-allowed" : "pointer",
              }}
            >
              {checklistSaving ? "Saving..." : "Save Checklist"}
            </button>
          </div>
        </form>
      )}

      {/* Ride Extension Request Form */}
      {showExtend && (
        <form
          onSubmit={handleExtendSubmit}
          style={{
            marginTop: "0.9rem",
            padding: "0.95rem",
            borderRadius: "10px",
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>Request Ride Extension</strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "flex-end" }}>
            <label style={{ fontSize: "0.82rem", color: "#334155", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
              <span>New Return Date &amp; Time</span>
              <input
                type="datetime-local"
                min={minExtensionStr}
                value={requestedDropAt}
                onChange={(e) => {
                  const val = e.target.value;
                  setRequestedDropAt(val);
                  if (val && new Date(val).getTime() < minExtendMs) {
                    setFeedback({
                      type: "error",
                      text: "Past dates or times before the current return time cannot be selected.",
                    });
                  } else if (feedback.type === "error") {
                    setFeedback({ type: "", text: "" });
                  }
                }}
                required
                style={{ padding: "0.45rem 0.65rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
              />
            </label>
            <div style={{ fontSize: "0.82rem", color: "#475569" }}>
              Extra Duration: <strong>+{estimatedExtraHours}h</strong> · Estimated Extra Cost:{" "}
              <strong>₹{estimatedExtraCost.toLocaleString("en-IN")}</strong>
            </div>
            <button
              type="submit"
              disabled={extendSaving}
              style={{
                marginLeft: "auto",
                padding: "0.48rem 0.95rem",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#16A34A",
                color: "#ffffff",
                fontWeight: "700",
                fontSize: "0.82rem",
                cursor: extendSaving ? "not-allowed" : "pointer",
              }}
            >
              {extendSaving ? "Submitting..." : "Submit Extension Request"}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
