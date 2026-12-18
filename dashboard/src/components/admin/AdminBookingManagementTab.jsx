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

function getFilterStatus(ride, filter) {
  if (filter === "Upcoming") return ride.status === "Confirmed";
  if (filter === "Active") return ride.status === "Active" || ride.status === "Overdue";
  return filter === "All" || ride.status === filter;
}

export default function AdminBookingManagementTab() {
  const { staffUser } = useAuth();
  const {
    rides,
    vehicles,
    hubs,
    adminModifyBooking,
    adminCancelBooking,
    reviewBookingExtension,
    updateDepositRefundStatus,
  } = useBooking();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [cancelId, setCancelId] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [historyId, setHistoryId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
    const result = await adminModifyBooking(editingId, draft, staffUser?.role || "admin");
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
    const reasonToUse = cancelReason.trim() || "Cancelled by admin";
    const result = await adminCancelBooking(cancelId, reasonToUse, staffUser?.role || "admin");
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
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head">
          <div>
            <h2 className="mr-adm-panel-title">Bookings ({filteredRides.length})</h2>
            <p className="mr-adm-table-sub">Filter bookings, modify assignments and schedules, or record a reasoned manual override.</p>
          </div>
          <div className="mr-adm-table-controls">
            <input
              className="mr-adm-search-input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search booking, rider, vehicle"
              aria-label="Search bookings"
            />
            <select className="mr-adm-filter-select" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter bookings">
              {["All", "Upcoming", "Active", "Completed", "Cancelled"].map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
        </div>
        <div className="mr-adm-table-wrap">
          <table className="mr-adm-table">
            <thead>
              <tr><th>BOOKING / RIDER</th><th>VEHICLE / SLOT</th><th>STATUS</th><th>PAID / ADJUSTMENT</th><th>ACTIONS</th></tr>
            </thead>
            <tbody>
              {filteredRides.length === 0 ? (
                <tr><td className="mr-adm-empty-row" colSpan={5}>No bookings match this filter.</td></tr>
              ) : filteredRides.map((ride) => (
                <tr key={ride.id}>
                  <td><strong>{ride.id}</strong><div className="mr-adm-booking-id">{ride.customerName || ride.customerEmail || "Rider"}</div></td>
                  <td>{ride.vehicle?.name || "Vehicle"}<div className="mr-adm-booking-id">{ride.pickupDate} {ride.pickupTime} · {ride.durationHours}h</div></td>
                  <td><span className={`mr-adm-pill ${ride.status === "Completed" ? "is-green" : ride.status === "Cancelled" ? "is-slate" : ride.status === "Overdue" ? "is-red" : "is-amber"}`}>{ride.status}</span></td>
                  <td>Booking total: ₹{Number(ride.bookingTotal ?? ride.totalPaid ?? 0).toLocaleString("en-IN")}<div className="mr-adm-booking-id">Paid: ₹{Number(ride.totalPaid || 0).toLocaleString("en-IN")}</div>
                    <div className="mr-adm-booking-id">
                      Deposit ({ride.depositRefund?.status || "held"}): ₹{Number(ride.securityDeposit || 0).toLocaleString("en-IN")}
                    </div>
                    {ride.extensionRequest && ride.extensionRequest.status !== "none" && (
                      <div className="mr-adm-booking-id" style={{ color: ride.extensionRequest.status === "pending" ? "#b45309" : "#15803d", fontWeight: 600 }}>
                        Ext {ride.extensionRequest.status}: +{ride.extensionRequest.extraHours}h (₹{ride.extensionRequest.extraCost})
                      </div>
                    )}
                    {ride.manualAdjustmentTotal ? <div className="mr-adm-booking-id">Net adjustment: ₹{ride.manualAdjustmentTotal}</div> : null}
                  </td>
                  <td>
                    <div className="mra-actions">
                      <button type="button" className="mr-adm-view-btn" onClick={() => startEditing(ride)}>Modify / Override</button>
                      <button type="button" className="mr-adm-view-btn" onClick={() => setHistoryId(historyId === ride.id ? "" : ride.id)}>History</button>
                      {ride.extensionRequest?.status === "pending" && (
                        <>
                          <button type="button" className="mr-adm-btn-primary" onClick={() => handleExtensionDecision(ride.id, "approved")}>
                            Approve Ext
                          </button>
                          <button type="button" className="mra-btn-danger" onClick={() => handleExtensionDecision(ride.id, "rejected")}>
                            Reject Ext
                          </button>
                        </>
                      )}
                      {ride.status === "Completed" && (
                        <select
                          aria-label={`Deposit refund status for ${ride.id}`}
                          className="mr-adm-filter-select"
                          value={ride.depositRefund?.status || "held"}
                          onChange={(e) => handleDepositRefundChange(ride, e.target.value)}
                        >
                          <option value="held">Deposit: Held</option>
                          <option value="processing">Deposit: Processing</option>
                          <option value="refunded">Deposit: Refunded</option>
                        </select>
                      )}
                      {ride.status !== "Cancelled" && ride.status !== "Completed" && (
                        <button type="button" className="mra-btn-danger" onClick={() => { setCancelId(ride.id); setEditingId(""); setError(""); }}>Cancel</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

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
                  <button type="submit" form="modify-booking-form" className="mr-adm-btn-primary">
                    Apply Override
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
                  {ride && (
                    <div style={{ padding: "0.75rem", borderRadius: "8px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "0.84rem", color: "#334155" }}>
                      <div><strong>Slot:</strong> {ride.pickupDate} {ride.pickupTime} · {ride.durationHours}h</div>
                      <div><strong>Total Paid:</strong> ₹{Number(ride.totalPaid || 0).toLocaleString("en-IN")}</div>
                    </div>
                  )}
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
                  <button type="submit" form="cancel-booking-form" className="mra-btn-danger">
                    Confirm Cancel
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
