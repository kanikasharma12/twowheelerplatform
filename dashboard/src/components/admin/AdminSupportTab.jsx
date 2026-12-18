import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const EMPTY_TICKET = {
  rideId: "GENERAL",
  customerName: "",
  category: "General query",
  subject: "",
  description: "",
  priority: "Normal",
};

export default function AdminSupportTab() {
  const { staffUser, users } = useAuth();
  const {
    rides,
    supportTickets,
    createSupportTicket,
    replySupportTicket,
    updateSupportTicket,
    resolveSupportTicket,
  } = useBooking();
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [selectedId, setSelectedId] = useState("");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [newTicket, setNewTicket] = useState(EMPTY_TICKET);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actorRole = staffUser?.role || "support";

  useEffect(() => {
    if (!selectedId && !createModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedId("");
        setCreateModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedId, createModalOpen]);

  const filteredTickets = useMemo(
    () =>
      supportTickets.filter(
        (ticket) =>
          (statusFilter === "All" || ticket.status === statusFilter) &&
          (priorityFilter === "All" || ticket.priority === priorityFilter)
      ),
    [supportTickets, statusFilter, priorityFilter]
  );
  const selectedTicket = selectedId
    ? supportTickets.find((ticket) => ticket.id === selectedId) || null
    : null;

  const createTicket = (event) => {
    event.preventDefault();
    const result = createSupportTicket(newTicket);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNewTicket(EMPTY_TICKET);
    setCreateModalOpen(false);
    setSelectedId(result.ticket.id);
    setMessage(`Ticket ${result.ticket.id} created.`);
    setError("");
  };

  const sendReply = (event) => {
    event.preventDefault();
    if (!selectedTicket) return;
    const result = replySupportTicket(selectedTicket.id, reply, actorRole);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setReply("");
    setError("");
    setMessage("Reply added to the ticket thread.");
  };

  const changeStatus = (status) => {
    if (!selectedTicket) return;
    if (status === "Resolved") {
      const result = resolveSupportTicket(
        selectedTicket.id,
        { status, resolutionNote: resolutionNote || "Resolved by support", refundAdjustment: 0 },
        actorRole
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setResolutionNote("");
    } else {
      const result = updateSupportTicket(
        selectedTicket.id,
        { status, priority: selectedTicket.priority || "Normal" },
        actorRole
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
    }
    setError("");
    setMessage(`Ticket ${selectedTicket.id} marked ${status}.`);
  };

  const changePriority = (priority) => {
    if (!selectedTicket) return;
    const result = updateSupportTicket(
      selectedTicket.id,
      { status: selectedTicket.status, priority },
      actorRole
    );
    if (!result.ok) setError(result.error);
    else setError("");
  };

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && !selectedId && !createModalOpen && <div className="mra-error" role="alert">{error}</div>}

      <section className="mr-adm-panel">
        <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2 className="mr-adm-panel-title">Support Queue ({filteredTickets.length})</h2>
            <p className="mr-adm-table-sub">Click any ticket row or &quot;View / Reply&quot; to inspect details, reply, and update status.</p>
          </div>
          <div className="mr-adm-table-controls">
            <select
              className="mr-adm-filter-select"
              aria-label="Filter by ticket status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {["All", "Open", "In Progress", "Resolved"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select
              className="mr-adm-filter-select"
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
            >
              {["All", "High", "Normal", "Low"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <button
              type="button"
              className="mr-adm-btn-primary"
              onClick={() => {
                setError("");
                setCreateModalOpen(true);
              }}
            >
              + New Ticket
            </button>
          </div>
        </div>

        <div className="mr-adm-table-wrap">
          <table className="mr-adm-table">
            <thead>
              <tr><th>TICKET / SUBJECT</th><th>CUSTOMER</th><th>PRIORITY</th><th>STATUS</th><th>ACTIONS</th></tr>
            </thead>
            <tbody>
              {filteredTickets.length === 0 ? (
                <tr><td className="mr-adm-empty-row" colSpan={5}>No tickets match the selected filters.</td></tr>
              ) : (
                filteredTickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      setSelectedId(ticket.id);
                      setError("");
                    }}
                  >
                    <td>
                      <strong>{ticket.subject}</strong>
                      <div className="mr-adm-booking-id">{ticket.id} · {ticket.category} · {ticket.rideId}</div>
                    </td>
                    <td>{ticket.customerName || "Customer"}</td>
                    <td>
                      <span className={`mr-adm-pill ${ticket.priority === "High" ? "is-red" : ticket.priority === "Low" ? "is-slate" : "is-amber"}`}>
                        {ticket.priority || "Normal"}
                      </span>
                    </td>
                    <td>
                      <span className={`mr-adm-pill ${ticket.status === "Resolved" ? "is-green" : "is-amber"}`}>
                        {ticket.status}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="mr-adm-view-btn"
                        onClick={() => {
                          setSelectedId(ticket.id);
                          setError("");
                        }}
                      >
                        View / Reply
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Ticket Details & Reply Modal */}
      {selectedTicket && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Support ticket ${selectedTicket.id}`}
          onClick={() => setSelectedId("")}
        >
          <div
            className="mr-adm-modal"
            style={{ maxWidth: "600px", width: "100%", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>{selectedTicket.subject}</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  {selectedTicket.id} · {selectedTicket.customerName || "Customer"} · {selectedTicket.rideId}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span className={`mr-adm-pill ${selectedTicket.status === "Resolved" ? "is-green" : "is-amber"}`}>
                  {selectedTicket.status}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedId("")}
                  className="mr-adm-modal-close"
                  aria-label="Close ticket modal"
                >
                  ×
                </button>
              </div>
            </div>

            <div style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              {error && <div className="mra-error" role="alert">{error}</div>}

              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Status</span>
                  <select
                    value={selectedTicket.status}
                    onChange={(event) => changeStatus(event.target.value)}
                  >
                    {["Open", "In Progress", "Resolved"].map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className="mra-field">
                  <span>Priority</span>
                  <select
                    value={selectedTicket.priority || "Normal"}
                    onChange={(event) => changePriority(event.target.value)}
                  >
                    {["Low", "Normal", "High"].map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mra-ticket-thread" aria-label="Ticket message thread">
                {(selectedTicket.messages || []).map((item) => (
                  <article className={`mra-thread-message ${item.role === "admin" ? "is-admin" : ""}`} key={item.id}>
                    <div><strong>{item.author}</strong><span>{item.createdAt}</span></div>
                    <p>{item.text}</p>
                  </article>
                ))}
                {!(selectedTicket.messages || []).length && (
                  <p className="mr-adm-table-sub">{selectedTicket.description || "No messages in this ticket yet."}</p>
                )}
                {selectedTicket.resolutionNote && (
                  <div className="mra-resolution-note"><strong>Resolution:</strong> {selectedTicket.resolutionNote}</div>
                )}
              </div>

              {selectedTicket.status !== "Resolved" && (
                <form id="support-reply-form" className="mra-form" onSubmit={sendReply}>
                  <label className="mra-field">
                    <span>Admin reply</span>
                    <textarea
                      required
                      rows={3}
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      placeholder="Write a response for the customer"
                    />
                  </label>
                </form>
              )}
            </div>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={() => setSelectedId("")}>
                Close
              </button>
              {selectedTicket.status !== "Resolved" && (
                <button type="submit" form="support-reply-form" className="mr-adm-btn-primary">
                  Send Reply
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create New Ticket Modal */}
      {createModalOpen && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Create support ticket"
          onClick={() => setCreateModalOpen(false)}
        >
          <div
            className="mr-adm-modal"
            style={{ maxWidth: "600px", width: "100%", maxHeight: "88vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Log a Customer Ticket</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  Create a complaint, payment/deposit dispute, damage claim, or general query.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="mr-adm-modal-close"
                aria-label="Close new ticket modal"
              >
                ×
              </button>
            </div>

            <form id="create-ticket-modal-form" onSubmit={createTicket} style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}>
              {error && <div className="mra-error" role="alert" style={{ marginBottom: "0.75rem" }}>{error}</div>}
              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Booking</span>
                  <select value={newTicket.rideId} onChange={(event) => setNewTicket((draft) => ({ ...draft, rideId: event.target.value }))}>
                    <option value="GENERAL">General enquiry</option>
                    {rides.map((ride) => <option value={ride.id} key={ride.id}>{ride.id} · {ride.vehicle?.name}</option>)}
                  </select>
                </label>
                <label className="mra-field">
                  <span>Customer</span>
                  <input value={newTicket.customerName} onChange={(event) => setNewTicket((draft) => ({ ...draft, customerName: event.target.value }))} placeholder={users[0]?.name || "Customer name"} />
                </label>
                <label className="mra-field">
                  <span>Category</span>
                  <select value={newTicket.category} onChange={(event) => setNewTicket((draft) => ({ ...draft, category: event.target.value }))}>
                    <option>General query</option><option>Complaint</option><option>Deposit dispute</option><option>Damage dispute</option><option>Payment / refund</option><option>Vehicle issue</option>
                  </select>
                </label>
                <label className="mra-field">
                  <span>Priority</span>
                  <select value={newTicket.priority} onChange={(event) => setNewTicket((draft) => ({ ...draft, priority: event.target.value }))}>
                    <option>Low</option><option>Normal</option><option>High</option>
                  </select>
                </label>
                <label className="mra-field mra-field-wide">
                  <span>Subject</span>
                  <input required value={newTicket.subject} onChange={(event) => setNewTicket((draft) => ({ ...draft, subject: event.target.value }))} />
                </label>
                <label className="mra-field mra-field-wide">
                  <span>Initial message</span>
                  <textarea rows={2} value={newTicket.description} onChange={(event) => setNewTicket((draft) => ({ ...draft, description: event.target.value }))} />
                </label>
              </div>
            </form>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={() => setCreateModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" form="create-ticket-modal-form" className="mr-adm-btn-primary">
                Create Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
