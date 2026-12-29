import { useEffect, useMemo, useState } from "react";
import { useBooking } from "../../context/BookingContext";
import {
  AUDIT_LOG_EVENT,
  clearAdminAuditLogs,
  readAdminAuditLogs,
} from "../../utils/auditLog";

const CATEGORIES = [
  "All",
  "Settings",
  "Reports",
  "Bookings",
  "Fleet",
  "Pricing",
  "Coupons",
  "Payments",
  "Support",
  "System",
];
const PAGE_SIZES = [10, 25, 50];

function inferAuditCategory(action = "") {
  const act = String(action).toUpperCase();
  if (act.includes("VEHICLE") || act.includes("MAINT") || act.includes("INSPECT")) return "Fleet";
  if (act.includes("PRICING")) return "Pricing";
  if (act.includes("COUPON")) return "Coupons";
  if (act.includes("PAYMENT") || act.includes("DEPOSIT") || act.includes("REFUND")) return "Payments";
  if (act.includes("SUPPORT")) return "Support";
  if (act.includes("BOOKING") || act.includes("EXTENSION")) return "Bookings";
  return "System";
}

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
  const { rides, auditLogs } = useBooking();
  const [sessionLogs, setSessionLogs] = useState(() => readAdminAuditLogs());
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const syncLogs = () => setSessionLogs(readAdminAuditLogs());
    window.addEventListener(AUDIT_LOG_EVENT, syncLogs);
    return () => window.removeEventListener(AUDIT_LOG_EVENT, syncLogs);
  }, []);

  const bookingHistoryLogs = useMemo(() => {
    const entries = [];
    (Array.isArray(rides) ? rides : []).forEach((ride) => {
      const historyList = Array.isArray(ride?.bookingHistory)
        ? ride.bookingHistory
        : Array.isArray(ride?.history)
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

  const operationLogs = useMemo(() => {
    return (Array.isArray(auditLogs) ? auditLogs : []).map((log, idx) => ({
      id: log.id || `ops-${idx}`,
      timestamp: log.createdAt || log.timestamp || "",
      actor: log.actorRole ? String(log.actorRole).toUpperCase() : "ADMIN",
      category: inferAuditCategory(log.action),
      action: log.action || "SYSTEM_EVENT",
      details: [log.targetId, log.details].filter(Boolean).join(" · "),
      source: "Operations Feed",
    }));
  }, [auditLogs]);

  const combinedLogs = useMemo(() => {
    const parseTs = (val) => {
      if (!val) return 0;
      const t = new Date(val).getTime();
      return Number.isNaN(t) ? 0 : t;
    };
    return [...sessionLogs, ...operationLogs, ...bookingHistoryLogs].sort(
      (a, b) => parseTs(b.createdAt || b.timestamp) - parseTs(a.createdAt || a.timestamp)
    );
  }, [sessionLogs, operationLogs, bookingHistoryLogs]);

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

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, safePage, pageSize]);

  const startIndex = filteredLogs.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredLogs.length);

  return (
    <div className="mra-stack">
      <section className="mr-adm-panel">
        <div
          className="mra-panel-heading"
          style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}
        >
          <div>
            <h2 className="mr-adm-panel-title">Audit Logs (Read-Only Activity Trail)</h2>
            <p className="mr-adm-table-sub">
              Live operations audit trail, session activity, and loaded booking history.
            </p>
          </div>
          <div className="mra-actions">
            <button
              type="button"
              className="mra-audit-clear-btn"
              onClick={() => clearAdminAuditLogs()}
              disabled={sessionLogs.length === 0}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              <span>Clear Session Logs</span>
            </button>
            <button
              type="button"
              className="mr-adm-export-btn"
              onClick={() => downloadAuditCsv(filteredLogs)}
              disabled={filteredLogs.length === 0}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>Export CSV</span>
            </button>
          </div>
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
              placeholder="Search actor, action, or details..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Search audit logs"
            />
          </div>

          <select
            className="mr-adm-filter-select"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter audit logs by category"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
              </option>
            ))}
          </select>

          <select
            className="mr-adm-filter-select"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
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

        <div className="mr-adm-table-wrap mr-adm-table-wrap--audit">
          <table className="mr-adm-table mr-adm-table--audit">
            <thead>
              <tr>
                <th>TIMESTAMP</th>
                <th>ACTOR</th>
                <th style={{ textAlign: "center" }}>CATEGORY</th>
                <th>ACTION</th>
                <th>DETAILS</th>
                <th style={{ textAlign: "center" }}>SOURCE</th>
              </tr>
            </thead>
            <tbody>
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="mr-adm-empty-row">
                    No activity recorded in this session yet. Actions like saving settings or exporting reports will appear here automatically.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="mra-audit-ts">{formatTimestamp(entry.timestamp)}</td>
                    <td>{entry.actor}</td>
                    <td style={{ textAlign: "center" }}>
                      <span className="mr-adm-pill mra-audit-pill is-slate">{entry.category}</span>
                    </td>
                    <td>
                      <strong>{entry.action}</strong>
                    </td>
                    <td>{entry.details || "—"}</td>
                    <td style={{ textAlign: "center" }}>
                      <span
                        className={`mr-adm-pill mra-audit-pill ${
                          entry.source === "Booking Record" ? "is-green" : "is-amber"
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

        {filteredLogs.length > 0 && (
          <div className="mra-pricing-pagination">
            <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
              Showing {startIndex}–{endIndex} of {filteredLogs.length} entries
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
    </div>
  );
}
