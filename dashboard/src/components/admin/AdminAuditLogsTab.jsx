import { useEffect, useMemo, useState } from "react";
import { useBooking } from "../../context/BookingContext";
import {
  AUDIT_LOG_EVENT,
  clearAdminAuditLogs,
  readAdminAuditLogs,
} from "../../utils/auditLog";

const CATEGORIES = ["All", "Settings", "Reports", "Bookings", "System"];

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadAuditCsv(rows) {
  const headers = ["Timestamp", "Actor", "Category", "Action", "Details", "Source"];
  const csvRows = rows.map((row) => [
    row.timestamp,
    row.actor,
    row.category,
    row.action,
    row.details,
    row.source,
  ]);
  const csv = [headers, ...csvRows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "motoride-session-audit-logs.csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatTimestamp(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function AdminAuditLogsTab() {
  const { rides } = useBooking();
  const [sessionLogs, setSessionLogs] = useState(() => readAdminAuditLogs());
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  useEffect(() => {
    const syncLogs = () => setSessionLogs(readAdminAuditLogs());
    window.addEventListener(AUDIT_LOG_EVENT, syncLogs);
    return () => window.removeEventListener(AUDIT_LOG_EVENT, syncLogs);
  }, []);

  const bookingHistoryLogs = useMemo(() => {
    const entries = [];
    (Array.isArray(rides) ? rides : []).forEach((ride) => {
      const historyList = Array.isArray(ride?.history)
        ? ride.history
        : Array.isArray(ride?.auditLogs)
        ? ride.auditLogs
        : [];
      historyList.forEach((item, idx) => {
        entries.push({
          id: `booking-${ride.id || ride._id}-${idx}`,
          timestamp: item.at || item.timestamp || item.createdAt || ride.updatedAt || "",
          actor: item.by || item.actor || "Admin / System",
          category: "Bookings",
          action: item.action || item.type || "Booking Update",
          details: [
            ride.id || ride._id,
            item.note || item.reason || item.details || "",
          ]
            .filter(Boolean)
            .join(" · "),
          source: "Booking Record",
        });
      });
    });
    return entries;
  }, [rides]);

  const combinedLogs = useMemo(() => {
    return [...sessionLogs, ...bookingHistoryLogs].sort((a, b) => {
      const ta = new Date(a.timestamp || 0).getTime();
      const tb = new Date(b.timestamp || 0).getTime();
      return tb - ta;
    });
  }, [sessionLogs, bookingHistoryLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedLogs.filter((entry) => {
      const matchesCat = categoryFilter === "All" || entry.category === categoryFilter;
      const matchesQuery =
        !q ||
        entry.actor.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [combinedLogs, searchQuery, categoryFilter]);

  return (
    <div className="mra-stack">
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2 className="mr-adm-panel-title">Audit Logs (Read-Only Activity Trail)</h2>
            <p className="mr-adm-table-sub">
              Real-time session activity and loaded booking history. No backend audit-log API is configured, so historical server-wide logs are not fabricated.
            </p>
          </div>
          <div className="mra-actions">
            <button
              type="button"
              className="mr-adm-btn-secondary"
              onClick={() => clearAdminAuditLogs()}
              disabled={sessionLogs.length === 0}
            >
              Clear Session Logs
            </button>
            <button
              type="button"
              className="mr-adm-export-btn"
              onClick={() => downloadAuditCsv(filteredLogs)}
              disabled={filteredLogs.length === 0}
            >
              Export CSV
            </button>
          </div>
        </div>

        <div
          className="mr-adm-table-controls"
          style={{ marginBottom: "1rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}
        >
          <input
            type="text"
            className="mr-adm-search-input"
            placeholder="Search actor, action, or details..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search audit logs"
            style={{ minWidth: "240px", flex: "1 1 240px" }}
          />
          <select
            className="mr-adm-filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter audit logs by category"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
              </option>
            ))}
          </select>
        </div>

        <div className="mr-adm-table-wrap">
          <table className="mr-adm-table">
            <thead>
              <tr>
                <th>TIMESTAMP</th>
                <th>ACTOR</th>
                <th>CATEGORY</th>
                <th>ACTION</th>
                <th>DETAILS</th>
                <th>SOURCE</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="mr-adm-empty-row">
                    No activity recorded in this session yet. Actions like saving settings or exporting reports will appear here automatically.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((entry) => (
                  <tr key={entry.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatTimestamp(entry.timestamp)}</td>
                    <td>{entry.actor}</td>
                    <td>
                      <span className="mr-adm-pill mr-adm-pill--pending">{entry.category}</span>
                    </td>
                    <td>
                      <strong>{entry.action}</strong>
                    </td>
                    <td>{entry.details || "—"}</td>
                    <td>
                      <span
                        className={`mr-adm-pill ${
                          entry.source === "Booking Record"
                            ? "mr-adm-pill--verified"
                            : "mr-adm-pill--pending"
                        }`}
                      >
                        {entry.source}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
