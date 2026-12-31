import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const PAGE_SIZES = [10, 25, 50];
const STATUS_FILTERS = [
  ["All", "All Statuses"],
  ["Open", "Open"],
  ["In Progress", "In Progress"],
  ["Resolved", "Resolved"],
];
const PRIORITY_FILTERS = [
  ["All", "All Priorities"],
  ["High", "High"],
  ["Normal", "Normal"],
  ["Low", "Low"],
];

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
    supportLoading,
    apiError,
    refreshSupportTickets,
    createSupportTicket,
    replySupportTicket,
    updateSupportTicket,
    resolveSupportTicket,
  } = useBooking();
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [newTicket, setNewTicket] = useState(EMPTY_TICKET);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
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

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return supportTickets.filter((ticket) => {
      const matchesStatus = statusFilter === "All" || ticket.status === statusFilter;
      const matchesPriority = priorityFilter === "All" || ticket.priority === priorityFilter;
      const matchesQuery =
        !q ||
        [ticket.id, ticket.subject, ticket.customerName, ticket.category, ticket.rideId]
          .some((val) => String(val || "").toLowerCase().includes(q));
      return matchesStatus && matchesPriority && matchesQuery;
    });
  }, [supportTickets, statusFilter, priorityFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTickets = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTickets.slice(start, start + pageSize);
  }, [filteredTickets, safePage, pageSize]);

  const startIndex = filteredTickets.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredTickets.length);
  const selectedTicket = selectedId
    ? supportTickets.find((ticket) => ticket.id === selectedId) || null
    : null;

  const createTicket = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const result = await createSupportTicket(newTicket);
    setIsSaving(false);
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

  const sendReply = async (event) => {
    event.preventDefault();
    if (!selectedTicket || isSaving) return;
    setIsSaving(true);
    const result = await replySupportTicket(selectedTicket.id, reply, actorRole);
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setReply("");
    setError("");
    setMessage("Reply added to the ticket thread.");
  };

  const changeStatus = async (status) => {
    if (!selectedTicket || isSaving) return;
    setIsSaving(true);
    if (status === "Resolved") {
      const result = await resolveSupportTicket(
        selectedTicket.id,
        { status, resolutionNote: resolutionNote || "Resolved by support", refundAdjustment: 0 },
        actorRole
      );
      setIsSaving(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setResolutionNote("");
    } else {
      const result = await updateSupportTicket(
        selectedTicket.id,
        { status, priority: selectedTicket.priority || "Normal" },
        actorRole
      );
      setIsSaving(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
    }
    setError("");
    setMessage(`Ticket ${selectedTicket.id} marked ${status}.`);
  };

  const changePriority = async (priority) => {
    if (!selectedTicket || isSaving) return;
    setIsSaving(true);
    const result = await updateSupportTicket(
      selectedTicket.id,
      { status: selectedTicket.status, priority },
      actorRole
    );
    setIsSaving(false);
    if (!result.ok) setError(result.error);
    else setError("");
  };

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && !selectedId && !createModalOpen && <div className="mra-error" role="alert">{error}</div>}
      {apiError && (
        <div
          className="mra-error"
          role="alert"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap" }}
        >
          <span>{apiError}</span>
          {refreshSupportTickets && (
            <button
              type="button"
              className="mr-adm-btn-secondary"
              onClick={() => refreshSupportTickets()}
            >
              Retry
            </button>
          )}
        </div>
      )}
      {supportLoading && supportTickets.length === 0 && (
        <div className="mr-adm-table-sub" role="status" style={{ padding: "0.25rem 0" }}>
          Loading support tickets from server...
        </div>
      )}

      <section className="mr-adm-panel">
        <div
          className="mra-panel-heading"
          style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}
        >
          <div>
            <h2 className="mr-adm-panel-title">Support Queue ({filteredTickets.length})</h2>
            <p className="mr-adm-table-sub">Click any ticket row or &quot;View / Reply&quot; to inspect details, reply, and update status.</p>
          </div>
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

        <div className="mr-adm-table-controls" style={{ marginBottom: "1rem" }}>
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
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search ticket, subject, customer..."
              aria-label="Search support tickets"
            />
          </div>

          <select
            className="mr-adm-filter-select"
            aria-label="Filter by ticket status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
          >
            {STATUS_FILTERS.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>

          <select
            className="mr-adm-filter-select"
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(event) => {
              setPriorityFilter(event.target.value);
              setCurrentPage(1);
            }}
          >
            {PRIORITY_FILTERS.map(([val, label]) => (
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

        <div className="mr-adm-table-wrap mr-adm-table-wrap--support">
          <table className="mr-adm-table mr-adm-table--support">
            <thead>
              <tr>
                <th>TICKET / SUBJECT</th>
                <th>CUSTOMER</th>
                <th style={{ textAlign: "center" }}>PRIORITY</th>
                <th style={{ textAlign: "center" }}>STATUS</th>
                <th style={{ textAlign: "center" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {supportLoading && supportTickets.length === 0 ? (
                <tr>
                  <td className="mr-adm-empty-row" colSpan={5}>
                    Loading support tickets...
                  </td>
                </tr>
              ) : paginatedTickets.length === 0 ? (
                <tr>
                  <td className="mr-adm-empty-row" colSpan={5}>
                    {apiError
                      ? "Could not load support tickets from server."
                      : supportTickets.length === 0
                      ? "No support tickets found yet."
                      : "No tickets match the selected filters."}
                  </td>
                </tr>
              ) : (
                paginatedTickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      setSelectedId(ticket.id);
                      setError("");
                    }}
                  >
                    <td>
                      <strong className="mra-support-subject">{ticket.subject}</strong>
                      <div className="mra-support-meta-row">
                        <span className="mra-support-chip mra-support-chip--id">{ticket.id}</span>
                        <span className="mra-support-chip">{ticket.category}</span>
                        {ticket.rideId && (
                          <span className="mra-support-chip mra-support-chip--id">{ticket.rideId}</span>
                        )}
                      </div>
                    </td>
                    <td>{ticket.customerName || "Customer"}</td>
                    <td style={{ textAlign: "center" }}>
                      <span className={`mr-adm-pill mra-support-pill ${ticket.priority === "High" ? "is-red" : ticket.priority === "Low" ? "is-slate" : "is-amber"}`}>
                        {ticket.priority || "Normal"}
                      </span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span className={`mr-adm-pill mra-support-pill ${ticket.status === "Resolved" ? "is-green" : "is-amber"}`}>
                        {ticket.status}
                      </span>
                    </td>
                    <td style={{ textAlign: "center", whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                      <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                        <button
                          type="button"
                          className="mr-adm-icon-btn mr-adm-icon-btn--view"
                          data-tooltip="View / Reply"
                          title="View / Reply"
                          aria-label={`View or reply to ticket ${ticket.id}`}
                          onClick={() => {
                            setSelectedId(ticket.id);
                            setError("");
                          }}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filteredTickets.length > 0 && (
          <div className="mra-pricing-pagination">
            <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
              Showing {startIndex}–{endIndex} of {filteredTickets.length} tickets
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
                    disabled={isSaving}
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
                    disabled={isSaving}
                    onChange={(event) => changePriority(event.target.value)}
                  >
                    {["Low", "Normal", "High"].map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                {selectedTicket.status !== "Resolved" && (
                  <label className="mra-field mra-field-wide">
                    <span>Resolution note (used when marking Resolved)</span>
                    <input
                      type="text"
                      value={resolutionNote}
                      disabled={isSaving}
                      onChange={(event) => setResolutionNote(event.target.value)}
                      placeholder="Enter resolution summary before setting status to Resolved"
                    />
                  </label>
                )}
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
                <button type="submit" form="support-reply-form" className="mr-adm-btn-primary" disabled={isSaving}>
                  {isSaving ? "Sending..." : "Send Reply"}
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
              <button type="submit" form="create-ticket-modal-form" className="mr-adm-btn-primary" disabled={isSaving}>
                {isSaving ? "Creating..." : "Create Ticket"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
