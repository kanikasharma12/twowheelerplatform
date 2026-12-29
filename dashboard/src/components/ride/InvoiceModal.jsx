/**
 * Digital invoice modal/panel for viewing booking charges, GST, extensions,
 * late return penalties, deposit status, deductions, and refunds (PAY-05, PAY-06, RID-06, RID-07).
 */
import { useEffect } from "react";
import { useBooking } from "../../context/BookingContext";
import { calculateFinalRideBill } from "../../utils/pricing";

export default function InvoiceModal() {
  const { activeInvoiceRide, setActiveInvoiceRide } = useBooking();

  useEffect(() => {
    if (!activeInvoiceRide) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setActiveInvoiceRide(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeInvoiceRide, setActiveInvoiceRide]);

  if (!activeInvoiceRide) return null;

  const ride = activeInvoiceRide;
  const bill =
    ride.finalBill ||
    calculateFinalRideBill(ride, {
      overdueMinutes: ride.overdueMinutes || 0,
      damageDeduction: ride.damageDeduction || 0,
    });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Digital GST Invoice for ${ride.id}`}
      onClick={() => setActiveInvoiceRide(null)}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        zIndex: 50,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "500px",
          backgroundColor: "#ffffff",
          borderRadius: "12px",
          border: "1px solid #e2e8f0",
          padding: "1.4rem",
          boxShadow: "0 12px 30px rgba(0,0,0,0.15)",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.15rem", color: "#0f172a" }}>
            Digital GST Invoice — {ride.id}
          </h2>
          <button
            type="button"
            onClick={() => setActiveInvoiceRide(null)}
            style={{
              border: "1px solid #cbd5e1",
              backgroundColor: "#f8fafc",
              borderRadius: "6px",
              padding: "0.25rem 0.6rem",
              cursor: "pointer",
              fontSize: "0.82rem",
            }}
          >
            Close
          </button>
        </div>

        <p style={{ margin: "0 0 0.9rem", fontSize: "0.82rem", color: "#64748b" }}>
          Issued: {ride.createdAt} • Pickup Hub: {ride.hubName}
          {ride.returnHubName ? ` • Return Hub: ${ride.returnHubName}` : ""}
        </p>

        <div style={{ borderTop: "1px solid #e2e8f0", borderBottom: "1px solid #e2e8f0", padding: "0.75rem 0", fontSize: "0.88rem", display: "flex", flexDirection: "column", gap: "0.45rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Vehicle</span>
            <strong>{ride.vehicle.name}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Duration & Helmets</span>
            <span>
              {ride.durationHours}h
              {ride.extensionHours > 0 ? ` (incl. +${ride.extensionHours}h ext)` : ""} •{" "}
              {Number(ride.helmetCount || 0)} Helmet(s)
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Ride Status</span>
            <strong>{ride.status}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Rental Payment Status</span>
            <strong>{ride.paymentStatus || "Paid"}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Rental + GST (excl. deposit)</span>
            <span>Rs. {bill.originalRentalPaid}</span>
          </div>
          {ride.bookingTotal != null && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Adjusted booking total</span>
              <strong>Rs. {ride.bookingTotal}</strong>
            </div>
          )}
          {ride.manualAdjustmentTotal ? (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Manual adjustments (negative values waive charges)</span>
              <span>Rs. {ride.manualAdjustmentTotal}</span>
            </div>
          ) : null}
          {bill.extensionCharges > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Extension Charges (incl. GST)</span>
              <span>Rs. {bill.extensionCharges}</span>
            </div>
          )}
          {bill.lateFee > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", color: "#b91c1c" }}>
              <span>
                Late Fee ({bill.lateBreakdown.lateHours}h @ Rs.{bill.lateBreakdown.lateRatePerHour}/hr after{" "}
                {bill.lateBreakdown.graceMinutes}m grace)
              </span>
              <span>Rs. {bill.lateFee}</span>
            </div>
          )}
          {bill.damageDeduction > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", color: "#b91c1c" }}>
              <span>Damage / Other Deduction</span>
              <span>Rs. {bill.damageDeduction}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Security Deposit Held</span>
            <span>
              Rs. {ride.securityDeposit} ({ride.depositStatus})
            </span>
          </div>
          {bill.depositDeducted > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", color: "#b45309" }}>
              <span>Deducted from Deposit</span>
              <span>- Rs. {bill.depositDeducted}</span>
            </div>
          )}
          {ride.refundAmount > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", color: "#15803d" }}>
              <span>Refund / Deposit Release</span>
              <strong>Rs. {ride.refundAmount}</strong>
            </div>
          )}
          {(ride.paymentRefunds || []).map((refund) => (
            <div key={refund.id} style={{ display: "flex", justifyContent: "space-between", color: "#15803d", gap: "0.75rem" }}>
              <span>{refund.type || "Payment"} refund{refund.reason ? ` — ${refund.reason}` : ""}</span>
              <strong>Rs. {refund.amount}</strong>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "1rem", marginTop: "0.35rem", paddingTop: "0.45rem", borderTop: "1px dashed #cbd5e1" }}>
            <strong>Total Paid Upfront (incl. Deposit)</strong>
            <strong>Rs. {ride.totalPaid}</strong>
          </div>
          {bill.balanceDue > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", color: "#b91c1c", fontWeight: "700" }}>
              <span>Additional Balance Due</span>
              <span>Rs. {bill.balanceDue}</span>
            </div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1rem" }}>
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              padding: "0.45rem 0.9rem",
              borderRadius: "6px",
              border: "none",
              backgroundColor: "#16A34A",
              color: "#ffffff",
              fontWeight: "600",
              cursor: "pointer",
              fontSize: "0.84rem",
            }}
          >
            Print / Save Invoice
          </button>
        </div>
      </div>
    </div>
  );
}
