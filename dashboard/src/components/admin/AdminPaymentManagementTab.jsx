import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const PAYMENT_FILTERS = ["All", "Paid", "Pending", "Failed", "Partially Refunded", "Refunded"];

export default function AdminPaymentManagementTab() {
  const { staffUser } = useAuth();
  const {
    rides,
    processPaymentRefund,
    updateRidePaymentStatus,
    settleBookingDeposit,
    setActiveInvoiceRide,
  } = useBooking();
  const [filter, setFilter] = useState("All");
  const [detailsRideId, setDetailsRideId] = useState("");
  const [refundRideId, setRefundRideId] = useState("");
  const [refundDraft, setRefundDraft] = useState({ amount: "", reason: "" });
  const [settlementRideId, setSettlementRideId] = useState("");
  const [settlementDraft, setSettlementDraft] = useState({ overdueMinutes: 0, damageDeduction: 0, note: "" });
  const [statusReasons, setStatusReasons] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actorRole = staffUser?.role || "admin";

  useEffect(() => {
    if (!detailsRideId && !refundRideId && !settlementRideId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setDetailsRideId("");
        setRefundRideId("");
        setSettlementRideId("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detailsRideId, refundRideId, settlementRideId]);

  const filteredRides = useMemo(
    () => rides.filter((ride) => filter === "All" || (ride.paymentStatus || "Paid") === filter),
    [rides, filter]
  );

  const submitRefund = (event) => {
    event.preventDefault();
    const result = processPaymentRefund(refundRideId, refundDraft.amount, refundDraft.reason, actorRole);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(`Refund of ₹${result.refund.amount.toLocaleString("en-IN")} recorded for ${refundRideId}.`);
    setError("");
    setRefundRideId("");
    setRefundDraft({ amount: "", reason: "" });
  };

  const submitSettlement = (event) => {
    event.preventDefault();
    const result = settleBookingDeposit(settlementRideId, settlementDraft, actorRole);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(
      `${settlementRideId}: released ₹${result.bill.depositRefundable.toLocaleString("en-IN")}; deducted ₹${result.bill.depositDeducted.toLocaleString("en-IN")} (late fee ₹${result.bill.lateFee}, damage ₹${result.bill.damageDeduction}).`
    );
    setError("");
    setSettlementRideId("");
  };

  const updatePaymentStatus = (ride, status) => {
    const result = updateRidePaymentStatus(ride.id, status, statusReasons[ride.id], actorRole);
    if (!result.ok) setError(result.error);
    else {
      setError("");
      setMessage(`${ride.id} payment marked ${status}.`);
    }
  };

  const detailsRide = detailsRideId ? rides.find((r) => r.id === detailsRideId) : null;
  const refundRide = refundRideId ? rides.find((r) => r.id === refundRideId) : null;
  const settlementRide = settlementRideId ? rides.find((r) => r.id === settlementRideId) : null;

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && !refundRideId && !settlementRideId && <div className="mra-error" role="alert">{error}</div>}
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head">
          <div>
            <h2 className="mr-adm-panel-title">Rental payments ({filteredRides.length})</h2>
            <p className="mr-adm-table-sub">Track payment status, refund history, invoices, and security-deposit settlement details.</p>
          </div>
          <select className="mr-adm-filter-select" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter payments">
            {PAYMENT_FILTERS.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>
        <div className="mr-adm-table-wrap">
          <table className="mr-adm-table">
            <thead>
              <tr><th>BOOKING</th><th>RENTAL PAYMENT</th><th>SECURITY DEPOSIT</th><th>PAYMENT STATUS</th><th>ACTIONS</th></tr>
            </thead>
            <tbody>
              {filteredRides.length === 0 ? (
                <tr><td className="mr-adm-empty-row" colSpan={5}>No payments match this status.</td></tr>
              ) : (
                filteredRides.map((ride) => {
                  const paymentStatus = ride.paymentStatus || "Paid";
                  const refunded = Number(ride.paymentRefundedAmount || 0);
                  const refundable = Math.max(
                    0,
                    Number(ride.totalPaid || 0) -
                      refunded -
                      Number(ride.depositSettlementRefunded || 0)
                  );
                  return (
                    <tr key={ride.id}>
                      <td><strong>{ride.id}</strong><div className="mr-adm-booking-id">{ride.vehicle?.name} · {ride.pickupDate}</div></td>
                      <td>
                        <strong>₹{Number(ride.totalPaid || 0).toLocaleString("en-IN")}</strong>
                        <div className="mr-adm-booking-id">Refunded ₹{refunded.toLocaleString("en-IN")}{ride.paymentRefunds?.length ? ` · ${ride.paymentRefunds.length} transaction(s)` : ""}</div>
                      </td>
                      <td>
                        <strong>₹{Number(ride.securityDeposit || 0).toLocaleString("en-IN")} · {ride.depositStatus || "Held"}</strong>
                        <div className="mr-adm-booking-id">Released ₹{Number(ride.depositSettlementRefunded || 0).toLocaleString("en-IN")} · Late ₹{ride.lateFee || 0} · Damage ₹{ride.damageDeduction || 0}</div>
                      </td>
                      <td>
                        <span className={`mr-adm-pill ${paymentStatus === "Paid" ? "is-green" : paymentStatus === "Failed" ? "is-red" : paymentStatus === "Pending" ? "is-amber" : "is-slate"}`}>{paymentStatus}</span>
                        <label className="mra-field mra-payment-status">
                          <span>Update status</span>
                          <select value={paymentStatus} onChange={(event) => updatePaymentStatus(ride, event.target.value)}>
                            {!["Paid", "Pending", "Failed"].includes(paymentStatus) && <option value={paymentStatus} disabled>{paymentStatus}</option>}
                            {["Paid", "Pending", "Failed"].map((status) => <option key={status}>{status}</option>)}
                          </select>
                        </label>
                        {["Paid", "Pending", "Failed"].includes(paymentStatus) && (
                          <input
                            className="mra-compact-input"
                            value={statusReasons[ride.id] || ""}
                            onChange={(event) => setStatusReasons((current) => ({ ...current, [ride.id]: event.target.value }))}
                            placeholder="Optional status note"
                            aria-label={`Payment note for ${ride.id}`}
                          />
                        )}
                      </td>
                      <td>
                        <div className="mra-actions">
                          <button type="button" className="mr-adm-view-btn" onClick={() => setDetailsRideId(ride.id)}>
                            Details
                          </button>
                          <button type="button" className="mr-adm-view-btn" onClick={() => setActiveInvoiceRide(ride)}>
                            Invoice
                          </button>
                          {refundable > 0 && (
                            <button
                              type="button"
                              className="mr-adm-view-btn"
                              onClick={() => {
                                setRefundRideId(ride.id);
                                setRefundDraft({ amount: String(refundable), reason: "" });
                                setSettlementRideId("");
                                setDetailsRideId("");
                                setError("");
                              }}
                            >
                              Refund
                            </button>
                          )}
                          {ride.depositStatus === "Held" && (
                            <button
                              type="button"
                              className="mr-adm-view-btn"
                              onClick={() => {
                                setSettlementRideId(ride.id);
                                setSettlementDraft({ overdueMinutes: ride.overdueMinutes || 0, damageDeduction: ride.damageDeduction || 0, note: "" });
                                setRefundRideId("");
                                setDetailsRideId("");
                                setError("");
                              }}
                            >
                              Settle deposit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Transaction Details Modal */}
      {detailsRide && (() => {
        const refunded = Number(detailsRide.paymentRefundedAmount || 0);
        const refundable = Math.max(
          0,
          Number(detailsRide.totalPaid || 0) - refunded - Number(detailsRide.depositSettlementRefunded || 0)
        );
        return (
          <div
            className="mr-adm-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`Payment details for ${detailsRide.id}`}
            onClick={() => setDetailsRideId("")}
          >
            <div
              className="mr-adm-modal"
              style={{ maxWidth: "560px", width: "100%", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mr-adm-modal-head">
                <div>
                  <h3 style={{ margin: 0 }}>Payment Details · {detailsRide.id}</h3>
                  <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                    {detailsRide.customerName || detailsRide.customerEmail || "Customer"} · {detailsRide.vehicle?.name || "Vehicle"}
                  </div>
                </div>
                <button type="button" onClick={() => setDetailsRideId("")} className="mr-adm-modal-close" aria-label="Close payment details modal">
                  ×
                </button>
              </div>

              <div style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <div className="mr-adm-modal-grid">
                  <div className="mr-adm-modal-field">
                    <span>Payment ID</span>
                    <strong style={{ fontFamily: "monospace", fontSize: "0.82rem" }}>
                      {detailsRide.payment?.razorpayPaymentId || detailsRide.payment?._id || detailsRide.id}
                    </strong>
                  </div>
                  <div className="mr-adm-modal-field">
                    <span>Booking Reference</span>
                    <strong style={{ fontFamily: "monospace", fontSize: "0.82rem" }}>{detailsRide.id}</strong>
                  </div>
                  <div className="mr-adm-modal-field">
                    <span>Paid Amount</span>
                    <strong>₹{Number(detailsRide.totalPaid || 0).toLocaleString("en-IN")}</strong>
                  </div>
                  <div className="mr-adm-modal-field">
                    <span>Payment Status</span>
                    <strong>{detailsRide.paymentStatus || "Paid"}</strong>
                  </div>
                  <div className="mr-adm-modal-field">
                    <span>Security Deposit</span>
                    <strong>₹{Number(detailsRide.securityDeposit || 0).toLocaleString("en-IN")} ({detailsRide.depositStatus || "Held"})</strong>
                  </div>
                  <div className="mr-adm-modal-field">
                    <span>Refunded Amount</span>
                    <strong>₹{refunded.toLocaleString("en-IN")}</strong>
                  </div>
                </div>

                {(detailsRide.paymentRefunds || []).length > 0 && (
                  <div className="mra-refund-history">
                    {detailsRide.paymentRefunds.map((refund) => (
                      <div key={refund.id}>
                        <strong>₹{refund.amount}</strong> · {refund.reason} <span>{refund.createdAt}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mr-adm-modal-foot">
                <button type="button" className="mr-adm-btn-secondary" onClick={() => setDetailsRideId("")}>
                  Close
                </button>
                {refundable > 0 && (
                  <button
                    type="button"
                    className="mr-adm-btn-primary"
                    onClick={() => {
                      setRefundRideId(detailsRide.id);
                      setRefundDraft({ amount: String(refundable), reason: "" });
                      setDetailsRideId("");
                      setError("");
                    }}
                  >
                    Process Refund
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Process Refund Modal */}
      {refundRide && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Process refund for ${refundRide.id}`}
          onClick={() => setRefundRideId("")}
        >
          <div
            className="mr-adm-modal"
            style={{ maxWidth: "560px", width: "100%", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Process Refund · {refundRide.id}</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  Paid ₹{Number(refundRide.totalPaid || 0).toLocaleString("en-IN")} · Deposit {refundRide.depositStatus || "Held"}
                </div>
              </div>
              <button type="button" onClick={() => setRefundRideId("")} className="mr-adm-modal-close" aria-label="Close refund modal">
                ×
              </button>
            </div>

            <form id="refund-modal-form" onSubmit={submitRefund} style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}>
              {error && <div className="mra-error" role="alert" style={{ marginBottom: "0.75rem" }}>{error}</div>}
              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Refund amount (₹)</span>
                  <input
                    type="number"
                    min="1"
                    max={Math.max(
                      0,
                      Number(refundRide.totalPaid || 0) -
                        Number(refundRide.paymentRefundedAmount || 0) -
                        Number(refundRide.depositSettlementRefunded || 0)
                    )}
                    required
                    value={refundDraft.amount}
                    onChange={(event) => setRefundDraft((draft) => ({ ...draft, amount: event.target.value }))}
                  />
                </label>
                <label className="mra-field mra-field-wide">
                  <span>Refund reason (required)</span>
                  <textarea
                    required
                    minLength={3}
                    rows={2}
                    value={refundDraft.reason}
                    onChange={(event) => setRefundDraft((draft) => ({ ...draft, reason: event.target.value }))}
                  />
                </label>
              </div>
              {(refundRide.paymentRefunds || []).length > 0 && (
                <div className="mra-refund-history" style={{ marginTop: "0.75rem" }}>
                  {refundRide.paymentRefunds.map((refund) => (
                    <div key={refund.id}><strong>₹{refund.amount}</strong> · {refund.reason} <span>{refund.createdAt}</span></div>
                  ))}
                </div>
              )}
            </form>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={() => setRefundRideId("")}>
                Cancel
              </button>
              <button type="submit" form="refund-modal-form" className="mr-adm-btn-primary">
                Record Refund
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Security Deposit Settlement Modal */}
      {settlementRide && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Settle deposit for ${settlementRide.id}`}
          onClick={() => setSettlementRideId("")}
        >
          <div
            className="mr-adm-modal"
            style={{ maxWidth: "560px", width: "100%", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Security Deposit Settlement · {settlementRide.id}</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  Held deposit: ₹{Number(settlementRide.securityDeposit || 0).toLocaleString("en-IN")}
                </div>
              </div>
              <button type="button" onClick={() => setSettlementRideId("")} className="mr-adm-modal-close" aria-label="Close settlement modal">
                ×
              </button>
            </div>

            <form id="settlement-modal-form" onSubmit={submitSettlement} style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}>
              {error && <div className="mra-error" role="alert" style={{ marginBottom: "0.75rem" }}>{error}</div>}
              <p className="mr-adm-table-sub" style={{ marginTop: 0 }}>
                Enter zero charges to release the full deposit. Deductions are itemized in the invoice and audit trail.
              </p>
              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Late minutes</span>
                  <input
                    type="number"
                    min="0"
                    value={settlementDraft.overdueMinutes}
                    onChange={(event) => setSettlementDraft((draft) => ({ ...draft, overdueMinutes: Number(event.target.value) }))}
                  />
                </label>
                <label className="mra-field">
                  <span>Damage deduction (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={settlementDraft.damageDeduction}
                    onChange={(event) => setSettlementDraft((draft) => ({ ...draft, damageDeduction: Number(event.target.value) }))}
                  />
                </label>
                <label className="mra-field mra-field-wide">
                  <span>Settlement reason (required)</span>
                  <textarea
                    required
                    minLength={3}
                    rows={2}
                    value={settlementDraft.note}
                    onChange={(event) => setSettlementDraft((draft) => ({ ...draft, note: event.target.value }))}
                  />
                </label>
              </div>
            </form>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={() => setSettlementRideId("")}>
                Cancel
              </button>
              <button type="submit" form="settlement-modal-form" className="mr-adm-btn-primary">
                Apply Settlement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
