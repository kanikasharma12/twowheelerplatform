import { useMemo, useState } from "react";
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
  const [selectedId, setSelectedId] = useState(() => supportTickets[0]?.id || "");
  const [reply, setReply] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [newTicket, setNewTicket] = useState(EMPTY_TICKET);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actorRole = staffUser?.role || "support";

  const filteredTickets = useMemo(
    () => supportTickets.filter((ticket) =>
      (statusFilter === "All" || ticket.status === statusFilter) &&
      (priorityFilter === "All" || ticket.priority === priorityFilter)
    ),
    [supportTickets, statusFilter, priorityFilter]
  );
  const selectedTicket = supportTickets.find((ticket) => ticket.id === selectedId) || filteredTickets[0] || null;

  const createTicket = (event) => {
    event.preventDefault();
    const result = createSupportTicket(newTicket);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSelectedId(result.ticket.id);
    setNewTicket(EMPTY_TICKET);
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
      const result = resolveSupportTicket(selectedTicket.id, { status, resolutionNote, refundAdjustment: 0 }, actorRole);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setResolutionNote("");
    } else {
      const result = updateSupportTicket(selectedTicket.id, { status, priority: selectedTicket.priority || "Normal" }, actorRole);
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
    const result = updateSupportTicket(selectedTicket.id, { status: selectedTicket.status, priority }, actorRole);
    if (!result.ok) setError(result.error);
    else setError("");
  };

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && <div className="mra-error" role="alert">{error}</div>}
      <section className="mr-adm-panel">
        <div className="mra-panel-heading">
          <div>
            <h2 className="mr-adm-panel-title">Log a customer ticket</h2>
            <p className="mr-adm-table-sub">Create a complaint, payment/deposit dispute, damage claim, or general query.</p>
          </div>
        </div>
        <form className="mra-form" onSubmit={createTicket}>
          <div className="mra-form-grid">
            <label className="mra-field"><span>Booking</span><select value={newTicket.rideId} onChange={(event) => setNewTicket((draft) => ({ ...draft, rideId: event.target.value }))}><option value="GENERAL">General enquiry</option>{rides.map((ride) => <option value={ride.id} key={ride.id}>{ride.id} · {ride.vehicle?.name}</option>)}</select></label>
            <label className="mra-field"><span>Customer</span><input value={newTicket.customerName} onChange={(event) => setNewTicket((draft) => ({ ...draft, customerName: event.target.value }))} placeholder={users[0]?.name || "Customer name"} /></label>
            <label className="mra-field"><span>Category</span><select value={newTicket.category} onChange={(event) => setNewTicket((draft) => ({ ...draft, category: event.target.value }))}><option>General query</option><option>Complaint</option><option>Deposit dispute</option><option>Damage dispute</option><option>Payment / refund</option><option>Vehicle issue</option></select></label>
            <label className="mra-field"><span>Priority</span><select value={newTicket.priority} onChange={(event) => setNewTicket((draft) => ({ ...draft, priority: event.target.value }))}><option>Low</option><option>Normal</option><option>High</option></select></label>
            <label className="mra-field"><span>Subject</span><input required value={newTicket.subject} onChange={(event) => setNewTicket((draft) => ({ ...draft, subject: event.target.value }))} /></label>
            <label className="mra-field"><span>Initial message</span><textarea rows={2} value={newTicket.description} onChange={(event) => setNewTicket((draft) => ({ ...draft, description: event.target.value }))} /></label>
          </div>
          <button type="submit" className="mr-adm-btn-primary">Create ticket</button>
        </form>
      </section>

      <section className="mr-adm-panel">
        <div className="mr-adm-table-head">
          <div>
            <h2 className="mr-adm-panel-title">Support queue ({filteredTickets.length})</h2>
            <p className="mr-adm-table-sub">Select a ticket to review the customer thread, reply, and resolve or re-open it.</p>
          </div>
          <div className="mr-adm-table-controls">
            <select className="mr-adm-filter-select" aria-label="Filter by ticket status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{["All", "Open", "In Progress", "Resolved"].map((item) => <option key={item}>{item}</option>)}</select>
            <select className="mr-adm-filter-select" aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>{["All", "High", "Normal", "Low"].map((item) => <option key={item}>{item}</option>)}</select>
          </div>
        </div>
        <div className="mra-support-layout">
          <div className="mra-ticket-list">
            {filteredTickets.length === 0 ? <p className="mr-adm-table-sub">No tickets match the selected filters.</p> : filteredTickets.map((ticket) => (
              <button type="button" className={`mra-ticket-item ${selectedTicket?.id === ticket.id ? "is-selected" : ""}`} key={ticket.id} onClick={() => { setSelectedId(ticket.id); setError(""); }}>
                <span className="mra-ticket-item-top"><strong>{ticket.id}</strong><span className={`mr-adm-pill ${ticket.priority === "High" ? "is-red" : ticket.priority === "Low" ? "is-slate" : "is-amber"}`}>{ticket.priority || "Normal"}</span></span>
                <strong>{ticket.subject}</strong>
                <span>{ticket.customerName} · {ticket.category}</span>
                <span className="mr-adm-pill is-slate">{ticket.status}</span>
              </button>
            ))}
          </div>

          {selectedTicket ? (
            <div className="mra-ticket-detail">
              <div className="mra-panel-heading">
                <div>
                  <h3>{selectedTicket.subject}</h3>
                  <p className="mr-adm-table-sub">{selectedTicket.id} · {selectedTicket.customerName} · {selectedTicket.rideId}</p>
                </div>
                <label className="mra-field"><span>Priority</span><select value={selectedTicket.priority || "Normal"} onChange={(event) => changePriority(event.target.value)}>{["Low", "Normal", "High"].map((item) => <option key={item}>{item}</option>)}</select></label>
              </div>
              <div className="mra-ticket-thread" aria-label="Ticket message thread">
                {(selectedTicket.messages || []).map((item) => (
                  <article className={`mra-thread-message ${item.role === "admin" ? "is-admin" : ""}`} key={item.id}>
                    <div><strong>{item.author}</strong><span>{item.createdAt}</span></div>
                    <p>{item.text}</p>
                  </article>
                ))}
                {!(selectedTicket.messages || []).length && <p className="mr-adm-table-sub">{selectedTicket.description || "No messages in this ticket yet."}</p>}
                {selectedTicket.resolutionNote && <div className="mra-resolution-note"><strong>Resolution:</strong> {selectedTicket.resolutionNote}</div>}
              </div>
              {selectedTicket.status !== "Resolved" && (
                <>
                  <form className="mra-form" onSubmit={sendReply}>
                    <label className="mra-field"><span>Admin reply</span><textarea required rows={3} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write a response for the customer" /></label>
                    <button type="submit" className="mr-adm-btn-primary">Send reply</button>
                  </form>
                  <div className="mra-resolution-actions">
                    <label className="mra-field"><span>Resolution note (required to resolve)</span><input value={resolutionNote} onChange={(event) => setResolutionNote(event.target.value)} /></label>
                    <div className="mra-actions">
                      <button type="button" className="mr-adm-btn-secondary" onClick={() => changeStatus("Open")}>Re-open</button>
                      <button type="button" className="mr-adm-btn-secondary" onClick={() => changeStatus("In Progress")}>In progress</button>
                      <button type="button" className="mr-adm-btn-primary" onClick={() => changeStatus("Resolved")}>Resolve ticket</button>
                    </div>
                  </div>
                </>
              )}
              {selectedTicket.status === "Resolved" && <button type="button" className="mr-adm-btn-secondary" onClick={() => changeStatus("In Progress")}>Re-open ticket</button>}
            </div>
          ) : <div className="mra-ticket-detail"><p className="mr-adm-table-sub">Select a ticket to see its thread.</p></div>}
        </div>
      </section>
    </div>
  );
}
