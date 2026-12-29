/**
 * Admin & Support tab for Booking Management (modify/cancel with audit trail),
 * Payment & Security Deposit Settlement (damage/late fee deductions),
 * Customer Complaints & Disputes resolution, and Audit Log viewer (Section 8).
 */
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import { clampNotPastDate, getTodayLocalDateStr } from "../../utils/dateUtils";

export default function AdminBookingsSupportTab() {
  const { staffUser } = useAuth();
  const user = staffUser || { role: "admin" };
  const {
    hubs,
    rides,
    supportTickets,
    auditLogs,
    adminModifyBooking,
    adminCancelBooking,
    settleBookingDeposit,
    createSupportTicket,
    resolveSupportTicket,
    setActiveInvoiceRide,
  } = useBooking();

  const [editingRideId, setEditingRideId] = useState(null);
  const [rideDraft, setRideDraft] = useState({});
  const [settlingRideId, setSettlingRideId] = useState(null);
  const [settleDraft, setSettleDraft] = useState({ damageDeduction: 0, overdueMinutes: 0, note: "" });
  const [ticketDrafts, setTicketDrafts] = useState({});
  const [newTicketForm, setNewTicketForm] = useState({
    rideId: rides[0]?.id || "BKG-9001",
    customerName: user.name,
    category: "Refund / Deposit",
    subject: "",
    description: "",
  });
  const [statusMessage, setStatusMessage] = useState("");

  const todayDate = getTodayLocalDateStr();

  const openModify = (ride) => {
    setEditingRideId(ride.id);
    setSettlingRideId(null);
    setRideDraft({
      hubId: ride.hubId,
      pickupDate: clampNotPastDate(ride.pickupDate, todayDate) || todayDate,
      pickupTime: ride.pickupTime || "10:00",
      durationHours: ride.durationHours,
      status: ride.status,
      note: "",
    });
  };

  const saveModify = async (rideId) => {
    const res = await adminModifyBooking(rideId, rideDraft, user.role);
    if (res?.ok) {
      setEditingRideId(null);
      setStatusMessage(`Booking ${rideId} updated and recorded in audit trail.`);
    } else if (res?.error) {
      setStatusMessage(res.error);
    }
  };

  const openSettle = (ride) => {
    setSettlingRideId(ride.id);
    setEditingRideId(null);
    setSettleDraft({
      damageDeduction: ride.damageDeduction || 0,
      overdueMinutes: ride.overdueMinutes || 0,
      note: "",
    });
  };

  const submitSettle = async (rideId) => {
    const res = await settleBookingDeposit(rideId, settleDraft, user.role);
    if (res.ok) {
      setSettlingRideId(null);
      setStatusMessage(
        `Deposit settled for ${rideId}: ${res.bill.depositStatus} (Refund Rs. ${res.bill.depositRefundable}).`
      );
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!newTicketForm.subject.trim()) return;
    const tkt = await createSupportTicket(newTicketForm);
    if (tkt?.ok) {
      setNewTicketForm((p) => ({ ...p, subject: "", description: "" }));
      setStatusMessage(`Support ticket ${tkt.ticket.id} logged.`);
    }
  };

  const handleResolveTicket = async (tkt) => {
    const draft = ticketDrafts[tkt.id] || {};
    const res = await resolveSupportTicket(
      tkt.id,
      {
        status: "Resolved",
        resolutionNote: draft.note || "Resolved after review by Support Team.",
        refundAdjustment: Number(draft.refundAdjustment || 0),
      },
      user.role
    );
    if (res?.ok) {
      setStatusMessage(`Ticket ${tkt.id} resolved and logged.`);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {statusMessage && (
        <div
          style={{
            padding: "0.7rem 0.95rem",
            borderRadius: "8px",
            backgroundColor: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#166534",
            fontSize: "0.84rem",
            fontWeight: "600",
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* Booking & Deposit Settlement Table */}
      <div
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: "10px",
          backgroundColor: "#ffffff",
          overflowX: "auto",
        }}
      >
        <div style={{ padding: "0.9rem 1rem", borderBottom: "1px solid #e2e8f0", fontWeight: "700", color: "#0f172a" }}>
          Bookings, Refunds & Deposit Settlements ({rides.length})
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
          <thead>
            <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
              <th style={{ padding: "0.7rem 0.85rem" }}>Booking</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Slot & Hub</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Status</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Payment & Deposit</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rides.map((ride) => (
              <tr key={ride.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "0.7rem 0.85rem" }}>
                  <strong style={{ color: "#0f172a" }}>{ride.id}</strong>
                  <div style={{ fontSize: "0.76rem", color: "#64748b" }}>{ride.vehicle.name}</div>
                </td>
                <td style={{ padding: "0.7rem 0.85rem", color: "#475569" }}>
                  <div>{ride.hubName}</div>
                  <div style={{ fontSize: "0.76rem", color: "#64748b" }}>
                    {ride.pickupDate} {ride.pickupTime} • {ride.durationHours}h
                  </div>
                </td>
                <td style={{ padding: "0.7rem 0.85rem" }}>
                  <span
                    style={{
                      fontSize: "0.74rem",
                      fontWeight: "700",
                      padding: "0.18rem 0.5rem",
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
                    {ride.status}
                  </span>
                </td>
                <td style={{ padding: "0.7rem 0.85rem", fontSize: "0.8rem", color: "#334155" }}>
                  <div>Paid: <strong>Rs. {ride.totalPaid}</strong></div>
                  <div>
                    Deposit Rs. {ride.securityDeposit} ({ride.depositStatus})
                    {ride.refundAmount > 0 ? ` • Refund: Rs. ${ride.refundAmount}` : ""}
                  </div>
                </td>
                <td style={{ padding: "0.7rem 0.85rem" }}>
                  <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => openModify(ride)}
                      style={{ padding: "0.3rem 0.58rem", borderRadius: "6px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "0.76rem", fontWeight: "600", cursor: "pointer" }}
                    >
                      Modify
                    </button>
                    <button
                      type="button"
                      onClick={() => openSettle(ride)}
                      style={{ padding: "0.3rem 0.58rem", borderRadius: "6px", border: "1px solid #16A34A", backgroundColor: "#f0fdf4", color: "#15803d", fontSize: "0.76rem", fontWeight: "600", cursor: "pointer" }}
                    >
                      Settle Deposit
                    </button>
                    {ride.status === "Confirmed" && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await adminCancelBooking(
                            ride.id,
                            `Cancelled by ${String(user.role || "admin").toUpperCase()}`,
                            user.role
                          );
                          if (res?.ok) {
                            setStatusMessage(`Booking ${ride.id} cancelled.`);
                          } else if (res?.error) {
                            setStatusMessage(res.error);
                          }
                        }}
                        style={{ padding: "0.3rem 0.58rem", borderRadius: "6px", border: "1px solid #fecaca", backgroundColor: "#fff5f5", color: "#b91c1c", fontSize: "0.76rem", fontWeight: "600", cursor: "pointer" }}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveInvoiceRide(ride)}
                      style={{ padding: "0.3rem 0.58rem", borderRadius: "6px", border: "1px solid #cbd5e1", backgroundColor: "#f8fafc", fontSize: "0.76rem", cursor: "pointer" }}
                    >
                      Invoice
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Inline Modify Booking Form */}
        {editingRideId && (
          <div style={{ padding: "1rem", borderTop: "1px solid #cbd5e1", backgroundColor: "#f8fafc" }}>
            <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
              Modify Booking {editingRideId} (Manual Override with Audit Trail)
            </strong>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "0.6rem", marginTop: "0.6rem", alignItems: "end" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
                Hub
                <select
                  value={rideDraft.hubId}
                  onChange={(e) => setRideDraft((p) => ({ ...p, hubId: e.target.value }))}
                  style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                >
                  {hubs.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
                Date
                <input
                  type="date"
                  min={todayDate}
                  value={rideDraft.pickupDate}
                  onChange={(e) =>
                    setRideDraft((p) => ({
                      ...p,
                      pickupDate: e.target.value
                        ? clampNotPastDate(e.target.value, todayDate)
                        : todayDate,
                    }))
                  }
                  style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
                Time
                <input
                  type="time"
                  value={rideDraft.pickupTime}
                  onChange={(e) => setRideDraft((p) => ({ ...p, pickupTime: e.target.value }))}
                  style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
                Hours
                <input
                  type="number"
                  min="1"
                  max="72"
                  value={rideDraft.durationHours}
                  onChange={(e) => setRideDraft((p) => ({ ...p, durationHours: Number(e.target.value) }))}
                  style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
                Status
                <select
                  value={rideDraft.status}
                  onChange={(e) => setRideDraft((p) => ({ ...p, status: e.target.value }))}
                  style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                >
                  <option value="Confirmed">Confirmed</option>
                  <option value="Active">Active</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
                Audit Reason
                <input
                  type="text"
                  value={rideDraft.note}
                  onChange={(e) => setRideDraft((p) => ({ ...p, note: e.target.value }))}
                  placeholder="Reason for override"
                  style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <div style={{ display: "flex", gap: "0.4rem" }}>
                <button
                  type="button"
                  onClick={() => saveModify(editingRideId)}
                  style={{ padding: "0.42rem 0.75rem", borderRadius: "6px", border: "none", backgroundColor: "#16A34A", color: "#ffffff", fontWeight: "600", fontSize: "0.8rem", cursor: "pointer" }}
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRideId(null)}
                  style={{ padding: "0.42rem 0.65rem", borderRadius: "6px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "0.8rem", cursor: "pointer" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Inline Deposit & Refund Settlement Form */}
        {settlingRideId && (
          <div style={{ padding: "1rem", borderTop: "1px solid #cbd5e1", backgroundColor: "#f0fdf4" }}>
            <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
              Settle Security Deposit & Deductions — {settlingRideId}
            </strong>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "0.6rem", marginTop: "0.6rem", alignItems: "end" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem" }}>
                Overdue Minutes (15m grace)
                <input
                  type="number"
                  min="0"
                  value={settleDraft.overdueMinutes}
                  onChange={(e) => setSettleDraft((p) => ({ ...p, overdueMinutes: Number(e.target.value) }))}
                  style={{ padding: "0.42rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem" }}>
                Damage / Fine Deduction (Rs.)
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={settleDraft.damageDeduction}
                  onChange={(e) => setSettleDraft((p) => ({ ...p, damageDeduction: Number(e.target.value) }))}
                  style={{ padding: "0.42rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem" }}>
                Settlement Note
                <input
                  type="text"
                  value={settleDraft.note}
                  onChange={(e) => setSettleDraft((p) => ({ ...p, note: e.target.value }))}
                  placeholder="e.g. Mirror scratch / Full refund"
                  style={{ padding: "0.42rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
              <div style={{ display: "flex", gap: "0.4rem" }}>
                <button
                  type="button"
                  onClick={() => submitSettle(settlingRideId)}
                  style={{ padding: "0.44rem 0.8rem", borderRadius: "6px", border: "none", backgroundColor: "#16A34A", color: "#ffffff", fontWeight: "600", fontSize: "0.8rem", cursor: "pointer" }}
                >
                  Apply Settlement
                </button>
                <button
                  type="button"
                  onClick={() => setSettlingRideId(null)}
                  style={{ padding: "0.44rem 0.65rem", borderRadius: "6px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "0.8rem", cursor: "pointer" }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Customer Complaints & Disputes Queue (Section 8 Support) */}
      <div
        style={{
          padding: "1.1rem",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
          display: "flex",
          flexDirection: "column",
          gap: "0.9rem",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "1.02rem", color: "#0f172a" }}>
          Support Team — Complaints & Disputes ({supportTickets.length})
        </h2>

        <form
          onSubmit={handleCreateTicket}
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "0.55rem", alignItems: "end", padding: "0.8rem", borderRadius: "8px", backgroundColor: "#f8fafc", border: "1px solid #e2e8f0" }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
            Booking ID
            <select
              value={newTicketForm.rideId}
              onChange={(e) => setNewTicketForm((p) => ({ ...p, rideId: e.target.value }))}
              style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            >
              {rides.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} ({r.vehicle.name})
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
            Category
            <select
              value={newTicketForm.category}
              onChange={(e) => setNewTicketForm((p) => ({ ...p, category: e.target.value }))}
              style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            >
              <option value="Refund / Deposit">Refund / Deposit</option>
              <option value="Damage Claim Dispute">Damage Claim Dispute</option>
              <option value="Vehicle Issue">Vehicle Issue</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.76rem" }}>
            Subject *
            <input
              type="text"
              value={newTicketForm.subject}
              onChange={(e) => setNewTicketForm((p) => ({ ...p, subject: e.target.value }))}
              placeholder="e.g. Late fee waiver request"
              style={{ padding: "0.4rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </label>
          <button
            type="submit"
            style={{ padding: "0.45rem 0.8rem", borderRadius: "6px", border: "none", backgroundColor: "#0f172a", color: "#ffffff", fontWeight: "600", fontSize: "0.8rem", cursor: "pointer" }}
          >
            + Log Dispute
          </button>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          {supportTickets.map((tkt) => {
            const draft = ticketDrafts[tkt.id] || {};
            const isResolved = tkt.status === "Resolved";
            return (
              <div
                key={tkt.id}
                style={{
                  padding: "0.85rem",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  backgroundColor: isResolved ? "#f0fdf4" : "#ffffff",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.55rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                  <div>
                    <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
                      {tkt.id} • {tkt.subject}
                    </strong>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>
                      Booking: {tkt.rideId} • Rider: {tkt.customerName} • Category: {tkt.category}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: "700",
                      padding: "0.18rem 0.5rem",
                      borderRadius: "999px",
                      backgroundColor: isResolved ? "#dcfce7" : "#fef3c7",
                      color: isResolved ? "#166534" : "#92400e",
                    }}
                  >
                    {tkt.status.toUpperCase()}
                  </span>
                </div>

                {tkt.description && (
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "#475569" }}>{tkt.description}</p>
                )}

                {isResolved ? (
                  <div style={{ fontSize: "0.8rem", color: "#15803d", fontWeight: "600" }}>
                    Resolution: {tkt.resolutionNote}
                    {tkt.refundAdjustment > 0 ? ` • Refund adjustment: Rs. ${tkt.refundAdjustment}` : ""}
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      type="text"
                      value={draft.note || ""}
                      onChange={(e) =>
                        setTicketDrafts((p) => ({
                          ...p,
                          [tkt.id]: { ...draft, note: e.target.value },
                        }))
                      }
                      placeholder="Resolution note..."
                      style={{ flex: 1, minWidth: "180px", padding: "0.38rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                    />
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={draft.refundAdjustment ?? 0}
                      onChange={(e) =>
                        setTicketDrafts((p) => ({
                          ...p,
                          [tkt.id]: { ...draft, refundAdjustment: e.target.value },
                        }))
                      }
                      placeholder="Refund Rs."
                      title="Optional refund adjustment (Rs.)"
                      style={{ width: "95px", padding: "0.38rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                    />
                    <button
                      type="button"
                      onClick={() => handleResolveTicket(tkt)}
                      style={{
                        padding: "0.4rem 0.8rem",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: "#16A34A",
                        color: "#ffffff",
                        fontWeight: "600",
                        fontSize: "0.8rem",
                        cursor: "pointer",
                      }}
                    >
                      Resolve Dispute
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Audit Log Viewer */}
      <div
        style={{
          padding: "1.1rem",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
        }}
      >
        <h2 style={{ margin: "0 0 0.65rem", fontSize: "1.02rem", color: "#0f172a" }}>
          Audit Log ({auditLogs.length} events)
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", maxHeight: "220px", overflowY: "auto" }}>
          {auditLogs.map((log) => (
            <div
              key={log.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.5rem",
                padding: "0.45rem 0.65rem",
                borderRadius: "6px",
                backgroundColor: "#f8fafc",
                fontSize: "0.8rem",
              }}
            >
              <span>
                <strong>[{log.actorRole.toUpperCase()}]</strong> {log.action} ({log.targetId}) —{" "}
                {log.details}
              </span>
              <span style={{ color: "#64748b" }}>{log.timestamp}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
