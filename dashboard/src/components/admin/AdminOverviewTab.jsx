/**
 * Admin Dashboard Executive Overview Tab
 * Renders 4 executive KPI cards (Net Rental Revenue, Active & Overdue Rentals,
 * Total Bookings, Fleet Utilisation with progress bar) + Operational Attention Queue
 * + vertical Recent Audit Trail timeline.
 */
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import AdminOverviewCharts from "./AdminOverviewCharts";

function getTimelineDotClass(action = "") {
  const act = String(action).toUpperCase();
  if (act.includes("MAINT") || act.includes("LATE") || act.includes("CANCEL")) {
    return "is-amber";
  }
  if (act.includes("CONFIRM") || act.includes("VERIFY") || act.includes("COMPLETE")) {
    return "is-green";
  }
  return "is-blue";
}

function getShortEventTag(log) {
  const act = String(log?.action || "").toUpperCase();
  if (act.includes("KYC")) return "KYC";
  if (act.includes("MAINT") || act.includes("VEHICLE") || act.includes("FLEET")) return "FLEET";
  if (act.includes("REFUND") || act.includes("DISPUTE")) return "SUPPORT";
  return String(log?.actorRole || "OPS").toUpperCase();
}

function isWithinDateWindow(ride, dateWindow) {
  if (!dateWindow || dateWindow === "all") return true;
  const rawDate = ride?.pickupDate || ride?.createdAtIso || ride?.createdAt;
  if (!rawDate) return false;
  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(String(rawDate)) ? `${rawDate}T00:00:00` : rawDate
  );
  if (Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (dateWindow === "today") {
    const endOfToday = new Date(startOfToday.getTime() + 86400000);
    return parsed >= startOfToday && parsed < endOfToday;
  }
  const days = dateWindow === "7d" ? 7 : 30;
  const cutoff = new Date(startOfToday.getTime() - (days - 1) * 86400000);
  return parsed >= cutoff;
}

export default function AdminOverviewTab({ dateWindow = "all", onNavigateTab }) {
  const { users } = useAuth();
  const { vehicles, rides, auditLogs, supportTickets } = useBooking();

  const scopedRides = rides.filter((r) => isWithinDateWindow(r, dateWindow));

  const activeFleet = vehicles.filter((v) => !v.retired);
  const availableCount = activeFleet.filter((v) => v.available && !v.maintenance).length;
  const maintenanceCount = activeFleet.filter((v) => v.maintenance).length;

  const overdueCount = scopedRides.filter((r) => r.status === "Overdue").length;
  const inTransitCount = scopedRides.filter((r) => r.status === "Active").length;
  const activeRentalsCount = overdueCount + inTransitCount;
  const confirmedCount = scopedRides.filter((r) => r.status === "Confirmed").length;
  const completedCount = scopedRides.filter((r) => r.status === "Completed").length;

  const collectedRides = scopedRides.filter(
    (r) =>
      r.status !== "Pending Payment" &&
      ["Paid", "Partially Refunded", "Refunded"].includes(r.paymentStatus)
  );
  const paidRides = collectedRides.filter((r) => r.status !== "Cancelled");
  const grossCollected = collectedRides.reduce((sum, r) => {
    const paid = Number(r.paidAmount ?? r.totalPaid ?? 0);
    const refunds =
      Number(r.paymentRefundedAmount || 0) + Number(r.depositSettlementRefunded || 0);
    return sum + Math.max(0, paid - refunds);
  }, 0);
  const periodScopeLabel =
    dateWindow === "today"
      ? "today"
      : dateWindow === "7d"
      ? "last 7d"
      : dateWindow === "30d"
      ? "last 30d"
      : "all time";
  const rentalRevenue = paidRides.reduce(
    (sum, r) =>
      sum +
      Math.max(0, Number(r.paidAmount ?? r.totalPaid ?? 0) - Number(r.securityDeposit || 0)) +
      Number(r.lateFee || 0) +
      Number(r.damageDeduction || 0) -
      Number(r.paymentRefundedAmount || 0),
    0
  );

  // Live Fleet Utilisation %: deployable (non-maintenance) bikes currently on active/overdue trips
  const deployableCount = Math.max(0, activeFleet.length - maintenanceCount);
  const bookedVehicleCount = activeFleet.filter((v) => !v.available && !v.maintenance).length;
  const liveInUseCount = Math.min(
    deployableCount,
    Math.max(activeRentalsCount, bookedVehicleCount)
  );
  const utilisationPct =
    deployableCount > 0 ? Math.min(100, Math.round((liveInUseCount / deployableCount) * 100)) : 0;

  const pendingKycCount = users.filter((u) => u.kycStatus === "pending").length;
  const urgentTicketsCount = supportTickets.filter((t) => {
    const status = String(t?.status || "").toLowerCase();
    const priority = String(t?.priority || "").toLowerCase();
    const isOpen = status !== "resolved" && status !== "closed";
    const isUrgentPriority = priority === "high" || priority === "urgent";
    return isOpen && isUrgentPriority;
  }).length;

  const queueItems = [
    {
      id: "queue-kyc",
      title: "Pending KYC Reviews",
      subtitle: "Driver licence & ID checks waiting approval",
      pill: `${pendingKycCount} Pending Reviews`,
      tone: pendingKycCount > 0 ? "is-amber" : "is-green",
      targetTab: "users",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      id: "queue-maint",
      title: "Workshop & Maintenance Queue",
      subtitle: "Two-wheelers scheduled for brake/hub inspection",
      pill: `${maintenanceCount} In Workshop`,
      tone: maintenanceCount > 0 ? "is-amber" : "is-green",
      targetTab: "fleet",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      ),
    },
    {
      id: "queue-disputes",
      title: "Support Tickets & Deposit Disputes",
      subtitle: "Open rider grace-period or refund reviews",
      pill: `${urgentTicketsCount} Urgent`,
      tone: urgentTicketsCount > 0 ? "is-red" : "is-green",
      targetTab: "support",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      ),
    },
  ];

  return (
    <>
      {/* 4 Executive KPI Cards */}
      <div className="mr-adm-kpi-grid">
        {/* 1) Net Rental Revenue */}
        <article className="mr-adm-kpi-card">
          <div className="mr-adm-kpi-top">
            <span className="mr-adm-kpi-label">Net Rental Revenue</span>
            <span className="mr-adm-kpi-ico is-green" aria-hidden="true">
              <strong style={{ fontSize: "0.95rem", fontWeight: 800 }}>₹</strong>
            </span>
          </div>
          <div className="mr-adm-kpi-val-row">
            <strong className="mr-adm-kpi-value">
              ₹{Number(rentalRevenue).toLocaleString("en-IN")}
            </strong>
          </div>
          <div className="mr-adm-kpi-sub">
            Collected ({periodScopeLabel}): ₹{Number(grossCollected).toLocaleString("en-IN")}
          </div>
        </article>

        {/* 2) Active & Overdue Rentals */}
        <article className="mr-adm-kpi-card">
          <div className="mr-adm-kpi-top">
            <span className="mr-adm-kpi-label">Active &amp; Overdue Rentals</span>
            <span className="mr-adm-kpi-ico is-amber" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </span>
          </div>
          <div className="mr-adm-kpi-val-row">
            <strong className="mr-adm-kpi-value">{activeRentalsCount}</strong>
          </div>
          <div className="mr-adm-kpi-sub">
            {overdueCount} overdue • {inTransitCount} in transit
          </div>
        </article>

        {/* 3) Total Bookings */}
        <article className="mr-adm-kpi-card">
          <div className="mr-adm-kpi-top">
            <span className="mr-adm-kpi-label">Total Bookings</span>
            <span className="mr-adm-kpi-ico is-slate" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </span>
          </div>
          <div className="mr-adm-kpi-val-row">
            <strong className="mr-adm-kpi-value">{scopedRides.length}</strong>
          </div>
          <div className="mr-adm-kpi-sub">
            {completedCount} completed • {confirmedCount} upcoming
          </div>
        </article>

        {/* 4) Fleet Utilisation */}
        <article
          className="mr-adm-kpi-card"
          title="Live percentage of deployable (non-maintenance) bikes currently on active or overdue trips"
        >
          <div className="mr-adm-kpi-top">
            <span className="mr-adm-kpi-label">Live Fleet Utilisation</span>
            <span className="mr-adm-kpi-ico is-green" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="5.5" cy="17.5" r="3" />
                <circle cx="18.5" cy="17.5" r="3" />
                <path d="M9 17.5h6l-1.8-6.5H9.5" />
                <path d="M13.5 11h3.5l1.5 6.5" />
              </svg>
            </span>
          </div>
          <div className="mr-adm-kpi-val-row">
            <strong className="mr-adm-kpi-value">{utilisationPct}%</strong>
          </div>
          <div className="mr-adm-kpi-sub">
            {liveInUseCount} on trip • {availableCount}/{activeFleet.length} ready • {maintenanceCount} maint.
          </div>
          <div className="mr-adm-progress-track" aria-hidden="true">
            <div
              className="mr-adm-progress-fill"
              style={{ width: `${utilisationPct}%` }}
            />
          </div>
        </article>
      </div>

      {/* Charts Row: Revenue Trend + Booking/Fleet Breakdown */}
      <AdminOverviewCharts
        scopedRides={scopedRides}
        activeFleet={activeFleet}
        periodScopeLabel={periodScopeLabel}
      />

      {/* Middle Row: Attention Queue + Recent Audit Trail */}
      <div className="mr-adm-mid-grid">
        <section className="mr-adm-panel" aria-label="Operational Attention Queue">
          <div className="mr-adm-panel-head">
            <h2 className="mr-adm-panel-title">Operational Attention Queue</h2>
            <span className="mr-adm-panel-badge">Click item to review</span>
          </div>

          <div className="mr-adm-queue-list">
            {queueItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="mr-adm-queue-row"
                onClick={() => onNavigateTab?.(item.targetTab)}
              >
                <div className="mr-adm-queue-left">
                  <span className={`mr-adm-queue-ico ${item.tone}`} aria-hidden="true">
                    {item.icon}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="mr-adm-queue-label">{item.title}</div>
                    <div className="mr-adm-queue-sub">{item.subtitle}</div>
                  </div>
                </div>

                <div className="mr-adm-queue-right">
                  <span className={`mr-adm-pill ${item.tone}`} style={{ whiteSpace: "nowrap" }}>{item.pill}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="mr-adm-panel" aria-label="Recent Audit Trail">
          <div className="mr-adm-panel-head">
            <h2 className="mr-adm-panel-title">Recent Audit Trail</h2>
            <span className="mr-adm-panel-badge">Live operations feed</span>
          </div>

          <div className="mr-adm-timeline">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="mr-adm-tl-item">
                <span className={`mr-adm-tl-dot ${getTimelineDotClass(log.action)}`} aria-hidden="true" />
                <div className="mr-adm-tl-top">
                  <div className="mr-adm-tl-meta">
                    <span className="mr-adm-tl-tag">{getShortEventTag(log)}</span>
                    <span className="mr-adm-tl-target">{log.targetId}</span>
                  </div>
                  <span className="mr-adm-tl-time">{log.timestamp}</span>
                </div>
                <div className="mr-adm-tl-desc" title={log.details}>
                  {log.details}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
