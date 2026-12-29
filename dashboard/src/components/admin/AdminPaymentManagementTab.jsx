import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const PAYMENT_FILTERS = [
  ["All", "All Statuses"],
  ["Paid", "Paid"],
  ["Pending", "Pending"],
  ["Failed", "Failed"],
  ["Partially Refunded", "Partially Refunded"],
  ["Refunded", "Refunded"],
];
const PAGE_SIZES = [10, 25, 50];

export default function AdminPaymentManagementTab() {
  const { staffUser } = useAuth();
  const {
    rides,
    bookingsLoading,
    apiError,
    refreshBookings,
    processPaymentRefund,
    updateRidePaymentStatus,
    settleBookingDeposit,
    setActiveInvoiceRide,
  } = useBooking();
  const [filter, setFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [detailsRideId, setDetailsRideId] = useState("");
  const [refundRideId, setRefundRideId] = useState("");
  const [refundDraft, setRefundDraft] = useState({ amount: "", reason: "" });
  const [settlementRideId, setSettlementRideId] = useState("");
  const [settlementDraft, setSettlementDraft] = useState({ overdueMinutes: 0, damageDeduction: 0, note: "" });
  const [statusReasons, setStatusReasons] = useState({});
  const [statusDrafts, setStatusDrafts] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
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

  const filteredRides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rides.filter((ride) => {
      const matchesStatus = filter === "All" || (ride.paymentStatus || "Paid") === filter;
      const matchesQuery =
        !q ||
        ride.id?.toLowerCase().includes(q) ||
        ride.vehicle?.name?.toLowerCase().includes(q) ||
        ride.customerName?.toLowerCase().includes(q) ||
        ride.customerEmail?.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [rides, filter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRides.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRides = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRides.slice(start, start + pageSize);
  }, [filteredRides, safePage, pageSize]);

  const startIndex = filteredRides.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredRides.length);

  const submitRefund = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const result = await processPaymentRefund(refundRideId, refundDraft.amount, refundDraft.reason, actorRole);
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(`Refund of ₹${result.refund.amount.toLocaleString("en-IN")} recorded for ${refundRideId}.`);
    setError("");
    setRefundRideId("");
    setRefundDraft({ amount: "", reason: "" });
  };

  const submitSettlement = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const result = await settleBookingDeposit(settlementRideId, settlementDraft, actorRole);
    setIsSaving(false);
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

  const updatePaymentStatus = async (ride, status) => {
    if (isSaving) return;
    setIsSaving(true);
    const result = await updateRidePaymentStatus(ride.id, status, statusReasons[ride.id], actorRole);
    setIsSaving(false);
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
      {apiError && (
        <div
          className="mra-error"
          role="alert"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap" }}
        >
          <span>{apiError}</span>
          {typeof refreshBookings === "function" && (
            <button
              type="button"
              className="mr-adm-btn-secondary"
              disabled={bookingsLoading}
              onClick={() => refreshBookings()}
            >
              {bookingsLoading ? "Retrying..." : "Retry"}
            </button>
          )}
        </div>
      )}
      {bookingsLoading && rides.length === 0 && (
        <div className="mra-muted" role="status" style={{ padding: "0.4rem 0.25rem", fontSize: "0.86rem" }}>
          Loading rental payments from server...
        </div>
      )}
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2 className="mr-adm-panel-title">Rental payments ({filteredRides.length})</h2>
            <p className="mr-adm-table-sub">Track payment status, refund history, invoices, and security-deposit settlement details.</p>
          </div>

          <div className="mr-adm-table-controls">
            <div className="mr-adm-search-wrap">
              <span className="mr-adm-search-ico" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </span>
              <input
                type="text"
                className="mr-adm-search-input"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search booking, vehicle, rider..."
                aria-label="Search payments"
              />
            </div>

            <select
              className="mr-adm-filter-select"
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter payments by status"
            >
              {PAYMENT_FILTERS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>

            <select
              className="mr-adm-filter-select"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setCurrentPage(1);
              }}
              aria-label="Rows per page"
              title="Rows per page"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mr-adm-table-wrap mr-adm-table-wrap--payments">
          <table className="mr-adm-table mr-adm-table--payments">
            <thead>
              <tr>
                <th>BOOKING</th>
                <th>RENTAL PAYMENT</th>
                <th>SECURITY DEPOSIT</th>
                <th style={{ textAlign: "center" }}>PAYMENT STATUS</th>
                <th style={{ textAlign: "center" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRides.length === 0 ? (
                <tr>
                  <td className="mr-adm-empty-row" colSpan={5}>
                    {bookingsLoading
                      ? "Loading payments..."
                      : apiError
                      ? "Could not load payments from server."
                      : "No payments match this status."}
                  </td>
                </tr>
              ) : (
                paginatedRides.map((ride) => {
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
                      <td>
                        <div className="mra-booking-mono-id" title={ride.id}>{ride.id}</div>
                        <div className="mra-payment-sub">
                          {ride.vehicle?.name || "Vehicle"} · <span className="mra-nowrap-date">{ride.pickupDate}</span>
                        </div>
                      </td>
                      <td className="mra-payment-num">
                        <strong>₹{Number(ride.totalPaid || 0).toLocaleString("en-IN")}</strong>
                        <div className="mra-payment-sub">
                          Refunded ₹{refunded.toLocaleString("en-IN")}
                          {ride.paymentRefunds?.length ? ` · ${ride.paymentRefunds.length} tx` : ""}
                        </div>
                      </td>
                      <td className="mra-payment-num">
                        <strong>₹{Number(ride.securityDeposit || 0).toLocaleString("en-IN")} · {ride.depositStatus || "Held"}</strong>
                        <div className="mra-payment-sub">
                          Released ₹{Number(ride.depositSettlementRefunded || 0).toLocaleString("en-IN")} · Late ₹{ride.lateFee || 0} · Damage ₹{ride.damageDeduction || 0}
                        </div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <span className={`mr-adm-pill mra-payment-pill ${paymentStatus === "Paid" ? "is-green" : paymentStatus === "Failed" ? "is-red" : paymentStatus === "Pending" ? "is-amber" : "is-slate"}`}>
                          {paymentStatus}
                        </span>
                      </td>
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div className="mra-booking-actions-stack">
                          <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                            <button
                              type="button"
                              className="mr-adm-icon-btn mr-adm-icon-btn--history"
                              data-tooltip="View details"
                              title="View details"
                              aria-label={`View payment details for ${ride.id}`}
                              onClick={() => {
                                setStatusDrafts((p) => ({ ...p, [ride.id]: ride.paymentStatus || "Paid" }));
                                setDetailsRideId(ride.id);
                              }}
                            >
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                            </button>

                            <button
                              type="button"
                              className="mr-adm-icon-btn mr-adm-icon-btn--view"
                              data-tooltip="View invoice"
                              title="View invoice"
                              aria-label={`View invoice for ${ride.id}`}
                              onClick={() => setActiveInvoiceRide(ride)}
                            >
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                <polyline points="14 2 14 8 20 8" />
                                <line x1="16" y1="13" x2="8" y2="13" />
                                <line x1="16" y1="17" x2="8" y2="17" />
                              </svg>
                            </button>

                            {refundable > 0 && (
                              <button
                                type="button"
                                className="mr-adm-icon-btn mr-adm-icon-btn--retire"
                                data-tooltip="Process refund"
                                title="Process refund"
                                aria-label={`Process refund for ${ride.id}`}
                                onClick={() => {
                                  setRefundRideId(ride.id);
                                  setRefundDraft({ amount: String(refundable), reason: "" });
                                  setSettlementRideId("");
                                  setDetailsRideId("");
                                  setError("");
                                }}
                              >
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <polyline points="1 4 1 10 7 10" />
                                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                                </svg>
                              </button>
                            )}
                          </div>

                          {ride.depositStatus === "Held" && (
                            <button
                              type="button"
                              className="mr-adm-btn-secondary"
                              style={{ height: "26px", padding: "0 0.55rem", fontSize: "0.71rem" }}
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

        {filteredRides.length > 0 && (
          <div className="mra-pricing-pagination">
            <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
              Showing {startIndex}–{endIndex} of {filteredRides.length} payments
            </span>
            <div className="mra-actions">
              <button
                type="button"
                className="mr-adm-btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#334155" }}>
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                className="mr-adm-btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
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
                {error && <div className="mra-error" role="alert">{error}</div>}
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

                <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: "0.75rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                  <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#0f172a" }}>Update Payment Status</div>
                  <div className="mra-form-grid">
                    <label className="mra-field">
                      <span>Status</span>
                      <select
                        value={statusDrafts[detailsRide.id] || detailsRide.paymentStatus || "Paid"}
                        onChange={(event) =>
                          setStatusDrafts((prev) => ({ ...prev, [detailsRide.id]: event.target.value }))
                        }
                      >
                        {!["Paid", "Pending", "Failed"].includes(detailsRide.paymentStatus || "Paid") && (
                          <option value={detailsRide.paymentStatus} disabled>
                            {detailsRide.paymentStatus}
                          </option>
                        )}
                        {["Paid", "Pending", "Failed"].map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </label>
                    <label className="mra-field">
                      <span>Optional status note</span>
                      <input
                        value={statusReasons[detailsRide.id] || ""}
                        onChange={(event) =>
                          setStatusReasons((current) => ({ ...current, [detailsRide.id]: event.target.value }))
                        }
                        placeholder="Optional status note"
                      />
                    </label>
                  </div>
                  <div>
                    <button
                      type="button"
                      className="mr-adm-btn-primary"
                      disabled={isSaving}
                      onClick={() =>
                        updatePaymentStatus(
                          detailsRide,
                          statusDrafts[detailsRide.id] || detailsRide.paymentStatus || "Paid"
                        )
                      }
                    >
                      {isSaving ? "Saving..." : "Save Status"}
                    </button>
                  </div>
                </div>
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
              <button type="submit" form="refund-modal-form" className="mr-adm-btn-primary" disabled={isSaving}>
                {isSaving ? "Processing..." : "Record Refund"}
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
              <button type="submit" form="settlement-modal-form" className="mr-adm-btn-primary" disabled={isSaving}>
                {isSaving ? "Applying..." : "Apply Settlement"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
