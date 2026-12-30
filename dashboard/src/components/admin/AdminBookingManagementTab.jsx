import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import { getTodayLocalDateStr } from "../../utils/dateUtils";

const EMPTY_DRAFT = {
  hubId: "",
  vehicleId: "",
  pickupDate: "",
  pickupTime: "",
  durationHours: 1,
  status: "Confirmed",
  adjustmentAmount: 0,
  reason: "",
};

const PAGE_SIZES = [10, 25, 50];
const STATUS_FILTERS = [
  ["All", "All Statuses"],
  ["Pending Payment", "Pending Payment"],
  ["Upcoming", "Upcoming"],
  ["Active", "Active"],
  ["Completed", "Completed"],
  ["Cancelled", "Cancelled"],
];

function getFilterStatus(ride, filter) {
  if (filter === "Upcoming") return ride.status === "Confirmed";
  if (filter === "Active") return ride.status === "Active" || ride.status === "Overdue";
  return filter === "All" || ride.status === filter;
}

function getBookingFinanceSummary(ride) {
  const bookingTotal = Number(ride?.bookingTotal ?? ride?.totalPaid ?? 0);
  const paymentStatus = String(ride?.paymentStatus || ride?.payment?.status || "").toLowerCase();
  const isUnpaidStatus =
    ride?.status === "Pending Payment" ||
    paymentStatus === "pending" ||
    paymentStatus === "unpaid" ||
    paymentStatus === "failed";

  const hasExplicitPaid =
    ride?.paidAmount !== undefined &&
    ride?.paidAmount !== null &&
    Number.isFinite(Number(ride?.paidAmount));

  const paidAmount = hasExplicitPaid
    ? Math.max(0, Number(ride.paidAmount))
    : isUnpaidStatus
    ? 0
    : Math.max(0, Number(ride?.totalPaid ?? bookingTotal));

  const dueAmount = Math.max(0, bookingTotal - paidAmount);
  return { bookingTotal, paidAmount, dueAmount };
}

export default function AdminBookingManagementTab() {
  const { staffUser } = useAuth();
  const {
    rides,
    vehicles,
    hubs,
    bookingsLoading,
    apiError,
    refreshBookings,
    adminModifyBooking,
    adminCancelBooking,
    reviewBookingExtension,
    updateDepositRefundStatus,
  } = useBooking();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [cancelId, setCancelId] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [historyId, setHistoryId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!historyId && !editingId && !cancelId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setHistoryId("");
        setEditingId("");
        setCancelId("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [historyId, editingId, cancelId]);

  const filteredRides = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rides.filter((ride) => {
      if (!getFilterStatus(ride, filter)) return false;
      return !query || [ride.id, ride.vehicle?.name, ride.customerName, ride.customerEmail]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [rides, filter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRides.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRides = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRides.slice(start, start + pageSize);
  }, [filteredRides, safePage, pageSize]);

  const startIndex = filteredRides.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredRides.length);

  const startEditing = (ride) => {
    setEditingId(ride.id);
    setCancelId("");
    setDraft({
      hubId: ride.hubId,
      vehicleId: ride.vehicle?.id || "",
      pickupDate: ride.pickupDate || "",
      pickupTime: ride.pickupTime || "10:00",
      durationHours: ride.durationHours || 1,
      status: ride.status || "Confirmed",
      adjustmentAmount: 0,
      reason: "",
    });
    setError("");
  };

  const saveOverride = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const result = await adminModifyBooking(editingId, draft, staffUser?.role || "admin");
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(`Booking ${editingId} updated in MongoDB.`);
    setError("");
    setEditingId("");
  };

  const cancelBooking = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const reasonToUse = cancelReason.trim() || "Cancelled by admin";
    const result = await adminCancelBooking(cancelId, reasonToUse, staffUser?.role || "admin");
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(`Booking ${cancelId} cancelled in MongoDB.`);
    setError("");
    setCancelId("");
    setCancelReason("");
  };

  const handleExtensionDecision = async (rideId, action) => {
    setError("");
    const result = await reviewBookingExtension(rideId, action, staffUser?.role || "admin");
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(`Extension request ${action} for booking ${rideId}.`);
  };

  const handleDepositRefundChange = async (ride, nextStatus) => {
    setError("");
    const result = await updateDepositRefundStatus(
      ride.id,
      nextStatus,
      ride.securityDeposit,
      staffUser?.role || "admin"
    );
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(`Deposit refund for ${ride.id} updated to ${nextStatus}.`);
  };

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && <div className="mra-error" role="alert">{error}</div>}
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
          Loading bookings from server...
        </div>
      )}
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head">
          <div>
            <h2 className="mr-adm-panel-title">Bookings ({filteredRides.length})</h2>
            <p className="mr-adm-table-sub">Filter bookings, modify assignments and schedules, or record a reasoned manual override.</p>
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
                className="mr-adm-search-input"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search booking, rider, vehicle"
                aria-label="Search bookings"
              />
            </div>

            <select
              className="mr-adm-filter-select"
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter bookings by status"
            >
              {STATUS_FILTERS.map(([val, label]) => (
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

        <div className="mr-adm-table-wrap mr-adm-table-wrap--bookings">
          <table className="mr-adm-table mr-adm-table--bookings">
            <thead>
              <tr>
                <th>BOOKING / RIDER</th>
                <th>VEHICLE / SLOT</th>
                <th style={{ textAlign: "center" }}>STATUS</th>
                <th>PAID / ADJUSTMENT</th>
                <th style={{ textAlign: "center" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRides.length === 0 ? (
                <tr>
                  <td className="mr-adm-empty-row" colSpan={5}>
                    {bookingsLoading
                      ? "Loading bookings..."
                      : apiError
                      ? "Could not load bookings from server."
                      : "No bookings match this filter."}
                  </td>
                </tr>
              ) : paginatedRides.map((ride) => (
                <tr key={ride.id}>
                  <td>
                    <div className="mra-booking-rider">{ride.customerName || ride.customerEmail || "Rider"}</div>
                    <div className="mra-booking-mono-id" title={ride.id}>{ride.id}</div>
                  </td>
                  <td>
                    <div className="mra-booking-vehicle">{ride.vehicle?.name || "Vehicle"}</div>
                    <div className="mr-adm-booking-slot">{ride.pickupDate} {ride.pickupTime} · {ride.durationHours}h</div>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <span className={`mr-adm-pill ${ride.status === "Completed" ? "is-green" : ride.status === "Cancelled" ? "is-slate" : ride.status === "Overdue" ? "is-red" : "is-amber"}`}>
                      {ride.status}
                    </span>
                  </td>
                  <td className="mra-booking-finance">
                    {(() => {
                      const { bookingTotal, paidAmount, dueAmount } = getBookingFinanceSummary(ride);
                      return (
                        <div>
                          Total: ₹{bookingTotal.toLocaleString("en-IN")} · Paid: ₹{paidAmount.toLocaleString("en-IN")} · Due: ₹{dueAmount.toLocaleString("en-IN")}
                        </div>
                      );
                    })()}
                    <div className="mra-booking-finance-sub">
                      Deposit ({ride.depositRefund?.status || "held"}): ₹{Number(ride.securityDeposit || 0).toLocaleString("en-IN")}
                    </div>
                    {ride.extensionRequest && ride.extensionRequest.status !== "none" && (
                      <div className="mra-booking-finance-sub" style={{ color: ride.extensionRequest.status === "pending" ? "#b45309" : "#15803d", fontWeight: 600 }}>
                        Ext {ride.extensionRequest.status}: +{ride.extensionRequest.extraHours}h (₹{ride.extensionRequest.extraCost})
                      </div>
                    )}
                    {ride.manualAdjustmentTotal ? (
                      <div className="mra-booking-finance-sub">Net adjustment: ₹{ride.manualAdjustmentTotal}</div>
                    ) : null}
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <div className="mra-booking-actions-stack">
                      <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                        <button
                          type="button"
                          className="mr-adm-icon-btn mr-adm-icon-btn--view"
                          data-tooltip="Modify / Override"
                          title="Modify / Override"
                          aria-label={`Modify or override booking ${ride.id}`}
                          onClick={() => startEditing(ride)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          className="mr-adm-icon-btn mr-adm-icon-btn--history"
                          data-tooltip="Booking History"
                          title="Booking History"
                          aria-label={`View history for booking ${ride.id}`}
                          onClick={() => setHistoryId(historyId === ride.id ? "" : ride.id)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                          </svg>
                        </button>

                        {ride.status !== "Cancelled" && ride.status !== "Completed" && (
                          <button
                            type="button"
                            className="mr-adm-icon-btn mr-adm-icon-btn--cancel"
                            data-tooltip="Cancel Booking"
                            title="Cancel Booking"
                            aria-label={`Cancel booking ${ride.id}`}
                            onClick={() => { setCancelId(ride.id); setEditingId(""); setError(""); }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="15" y1="9" x2="9" y2="15" />
                              <line x1="9" y1="9" x2="15" y2="15" />
                            </svg>
                          </button>
                        )}
                      </div>

                      {ride.extensionRequest?.status === "pending" && (
                        <div className="mra-booking-sub-actions">
                          <button type="button" className="mr-adm-btn-primary" style={{ height: "28px", padding: "0 0.55rem", fontSize: "0.72rem" }} onClick={() => handleExtensionDecision(ride.id, "approved")}>
                            Approve Ext
                          </button>
                          <button type="button" className="mra-btn-danger" style={{ height: "28px", padding: "0 0.55rem", fontSize: "0.72rem" }} onClick={() => handleExtensionDecision(ride.id, "rejected")}>
                            Reject Ext
                          </button>
                        </div>
                      )}

                      {ride.status === "Completed" && (
                        <select
                          aria-label={`Deposit refund status for ${ride.id}`}
                          className="mr-adm-filter-select mra-booking-deposit-select"
                          value={ride.depositRefund?.status || "held"}
                          onChange={(e) => handleDepositRefundChange(ride, e.target.value)}
                        >
                          <option value="held">Deposit: Held</option>
                          <option value="processing">Deposit: Processing</option>
                          <option value="refunded">Deposit: Refunded</option>
                        </select>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredRides.length > 0 && (
          <div className="mra-pricing-pagination">
            <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
              Showing {startIndex}–{endIndex} of {filteredRides.length} bookings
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

        {editingId && (() => {
          const ride = rides.find((item) => item.id === editingId);
          return (
            <div
              className="mr-adm-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Modify or override booking ${editingId}`}
              onClick={() => setEditingId("")}
            >
              <div
                className="mr-adm-modal"
                style={{
                  maxWidth: "680px",
                  width: "100%",
                  maxHeight: "88vh",
                  display: "flex",
                  flexDirection: "column",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mr-adm-modal-head">
                  <div>
                    <h3 style={{ margin: 0 }}>Modify / Override · {editingId}</h3>
                    {ride && (
                      <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                        {ride.customerName || ride.customerEmail || "Rider"} · {ride.vehicle?.name || "Vehicle"}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingId("")}
                    className="mr-adm-modal-close"
                    aria-label="Close modify modal"
                  >
                    ×
                  </button>
                </div>

                <form id="modify-booking-form" onSubmit={saveOverride} style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}>
                  {error && <div className="mra-error" role="alert" style={{ marginBottom: "0.75rem" }}>{error}</div>}
                  <p className="mr-adm-table-sub" style={{ marginTop: 0 }}>
                    The mandatory reason is added to booking history and the Dashboard audit trail. Adjustment may be negative to waive a charge.
                  </p>
                  <div className="mra-form-grid">
                    <label className="mra-field"><span>Pickup hub</span><select required value={draft.hubId} onChange={(e) => setDraft((d) => ({ ...d, hubId: e.target.value }))}>{hubs.map((hub) => <option key={hub.id} value={hub.id}>{hub.name}</option>)}</select></label>
                    <label className="mra-field"><span>Assigned vehicle</span><select required value={draft.vehicleId} onChange={(e) => setDraft((d) => ({ ...d, vehicleId: e.target.value }))}>{vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.name}{vehicle.retired ? " (retired)" : ""}</option>)}</select></label>
                    <label className="mra-field"><span>Pickup date</span><input type="date" min={getTodayLocalDateStr()} required value={draft.pickupDate} onChange={(e) => setDraft((d) => ({ ...d, pickupDate: e.target.value }))} /></label>
                    <label className="mra-field"><span>Pickup time</span><input type="time" required value={draft.pickupTime} onChange={(e) => setDraft((d) => ({ ...d, pickupTime: e.target.value }))} /></label>
                    <label className="mra-field"><span>Duration (hours)</span><input type="number" min="1" max="720" required value={draft.durationHours} onChange={(e) => setDraft((d) => ({ ...d, durationHours: Number(e.target.value) }))} /></label>
                    <label className="mra-field"><span>Force status</span><select value={draft.status} onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}>{["Confirmed", "Active", "Overdue", "Completed", "Cancelled"].map((status) => <option key={status}>{status}</option>)}</select></label>
                    <label className="mra-field"><span>Charge adjustment (₹)</span><input type="number" step="1" value={draft.adjustmentAmount} onChange={(e) => setDraft((d) => ({ ...d, adjustmentAmount: e.target.value }))} /></label>
                    <label className="mra-field mra-field-wide"><span>Reason (required)</span><textarea required minLength={3} value={draft.reason} onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))} placeholder="Explain why this booking is being overridden" rows={2} /></label>
                  </div>
                </form>

                <div className="mr-adm-modal-foot">
                  <button type="button" className="mr-adm-btn-secondary" onClick={() => setEditingId("")}>
                    Close
                  </button>
                  <button type="submit" form="modify-booking-form" className="mr-adm-btn-primary" disabled={isSaving}>
                    {isSaving ? "Saving..." : "Apply Override"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {cancelId && (() => {
          const ride = rides.find((item) => item.id === cancelId);
          return (
            <div
              className="mr-adm-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Cancel booking ${cancelId}`}
              onClick={() => setCancelId("")}
            >
              <div
                className="mr-adm-modal"
                style={{
                  maxWidth: "480px",
                  width: "100%",
                  maxHeight: "85vh",
                  display: "flex",
                  flexDirection: "column",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mr-adm-modal-head">
                  <div>
                    <h3 style={{ margin: 0 }}>Cancel Booking · {cancelId}</h3>
                    {ride && (
                      <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                        {ride.customerName || ride.customerEmail || "Rider"} · {ride.vehicle?.name || "Vehicle"}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCancelId("")}
                    className="mr-adm-modal-close"
                    aria-label="Close cancel modal"
                  >
                    ×
                  </button>
                </div>

                <form id="cancel-booking-form" onSubmit={cancelBooking} style={{ overflowY: "auto", margin: "0.75rem 0", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {error && <div className="mra-error" role="alert">{error}</div>}
                  {ride && (() => {
                    const { paidAmount, dueAmount } = getBookingFinanceSummary(ride);
                    return (
                      <div style={{ padding: "0.75rem", borderRadius: "8px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "0.84rem", color: "#334155" }}>
                        <div><strong>Slot:</strong> {ride.pickupDate} {ride.pickupTime} · {ride.durationHours}h</div>
                        <div><strong>Total Paid:</strong> ₹{paidAmount.toLocaleString("en-IN")} · <strong>Due:</strong> ₹{dueAmount.toLocaleString("en-IN")}</div>
                      </div>
                    );
                  })()}
                  <label className="mra-field">
                    <span>Cancellation Reason (optional)</span>
                    <textarea
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Optional note for audit trail (defaults to 'Cancelled by admin')"
                      rows={2}
                    />
                  </label>
                </form>

                <div className="mr-adm-modal-foot">
                  <button type="button" className="mr-adm-btn-secondary" onClick={() => setCancelId("")}>
                    Keep Booking
                  </button>
                  <button type="submit" form="cancel-booking-form" className="mra-btn-danger" disabled={isSaving}>
                    {isSaving ? "Cancelling..." : "Confirm Cancel"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {historyId && (() => {
          const ride = rides.find((item) => item.id === historyId);
          const history = ride?.bookingHistory || [];
          return (
            <div
              className="mr-adm-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Booking history for ${historyId}`}
              onClick={() => setHistoryId("")}
            >
              <div
                className="mr-adm-modal"
                style={{
                  maxWidth: "560px",
                  width: "100%",
                  maxHeight: "85vh",
                  display: "flex",
                  flexDirection: "column",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mr-adm-modal-head">
                  <div>
                    <h3 style={{ margin: 0 }}>Booking History · {historyId}</h3>
                    {ride && (
                      <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                        {ride.customerName || ride.customerEmail || "Rider"} · {ride.vehicle?.name || "Vehicle"}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setHistoryId("")}
                    className="mr-adm-modal-close"
                    aria-label="Close history modal"
                  >
                    ×
                  </button>
                </div>

                <div style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}>
                  {history.length === 0 ? (
                    <p className="mr-adm-table-sub" style={{ margin: 0 }}>
                      No booking changes have been recorded.
                    </p>
                  ) : (
                    <ol className="mra-history-list" style={{ margin: 0 }}>
                      {history.slice().reverse().map((entry) => (
                        <li key={entry.id}>
                          <strong>{entry.action}</strong> · {entry.createdAt}
                          {entry.changedBy ? ` · By ${entry.changedBy}` : ""}
                          <div>{entry.details}</div>
                          <div>Reason: {entry.reason}</div>
                          {entry.adjustmentAmount ? (
                            <div>Adjustment: ₹{entry.adjustmentAmount}</div>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="mr-adm-modal-foot">
                  <button
                    type="button"
                    className="mr-adm-btn-secondary"
                    onClick={() => setHistoryId("")}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </section>
    </div>
  );
}
