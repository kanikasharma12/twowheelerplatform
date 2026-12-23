import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import { recordAdminAudit } from "../../utils/auditLog";

const REPORTS = [
  "Revenue Report",
  "Bookings Report",
  "Fleet Utilisation Report",
  "Customer Report",
];
const BOOKING_STATUSES = ["All", "Confirmed", "Active", "Completed", "Cancelled"];

function inRange(date, from, until) {
  if (!date) return !from && !until;
  return (!from || date >= from) && (!until || date <= until);
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(filename, headers, rows) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function amount(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function AdminReportsTab() {
  const { users, staffUser } = useAuth();
  const { rides, vehicles } = useBooking();
  const [activeReport, setActiveReport] = useState(REPORTS[0]);
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [hubFilter, setHubFilter] = useState("All");

  const hubOptions = useMemo(() => {
    const set = new Set();
    vehicles.forEach((v) => {
      if (v?.hubName) set.add(v.hubName);
    });
    rides.forEach((r) => {
      if (r?.hubName) set.add(r.hubName);
      if (r?.vehicle?.hubName) set.add(r.vehicle.hubName);
    });
    return ["All", ...Array.from(set).sort()];
  }, [vehicles, rides]);

  const filteredRides = useMemo(
    () =>
      rides.filter((ride) => {
        const matchesDate = inRange(ride.pickupDate, fromDate, untilDate);
        const matchesStatus =
          statusFilter === "All" ||
          String(ride.status || "").toLowerCase() === statusFilter.toLowerCase();
        const rideHub = ride.hubName || ride.vehicle?.hubName || "";
        const matchesHub = hubFilter === "All" || rideHub === hubFilter;
        return matchesDate && matchesStatus && matchesHub;
      }),
    [rides, fromDate, untilDate, statusFilter, hubFilter]
  );
  const revenueRows = useMemo(() => filteredRides.map((ride) => {
    const rental = Math.max(0, Number(ride.totalPaid || 0) - Number(ride.securityDeposit || 0));
    const manualRefunds = (ride.paymentRefunds || [])
      .filter((refund) => refund.type === "Manual")
      .reduce((total, refund) => total + Number(refund.amount || 0), 0);
    const refunds = Number(ride.paymentRefundedAmount || 0) + Number(ride.depositSettlementRefunded || 0);
    const collected = ["Paid", "Partially Refunded", "Refunded"].includes(ride.paymentStatus || "Paid")
      ? Math.max(0, Number(ride.totalPaid || 0) - refunds)
      : 0;
    return {
      date: ride.pickupDate,
      booking: ride.id,
      vehicle: ride.vehicle?.name || "Vehicle",
      status: ride.status,
      rental,
      late: Number(ride.lateFee || 0),
      damage: Number(ride.damageDeduction || 0),
      collected,
      refunds,
      netRevenue: ride.status === "Cancelled"
        ? 0
        : Math.max(0, rental + Number(ride.lateFee || 0) + Number(ride.damageDeduction || 0) - manualRefunds),
    };
  }), [filteredRides]);

  const rangeDayCount = useMemo(() => {
    if (fromDate && untilDate) {
      return Math.max(1, Math.floor((new Date(`${untilDate}T00:00:00`) - new Date(`${fromDate}T00:00:00`)) / 86400000) + 1);
    }
    const dates = filteredRides.map((ride) => ride.pickupDate).filter(Boolean).sort();
    if (dates.length === 0) return 30;
    return Math.max(1, Math.floor((new Date(`${dates[dates.length - 1]}T00:00:00`) - new Date(`${dates[0]}T00:00:00`)) / 86400000) + 1);
  }, [fromDate, untilDate, filteredRides]);

  const fleetRows = useMemo(() => vehicles
    .filter((vehicle) => hubFilter === "All" || vehicle.hubName === hubFilter)
    .map((vehicle) => {
      const bookings = filteredRides.filter((ride) => ride.vehicle?.id === vehicle.id);
      const bookedHours = bookings.reduce((total, ride) => total + Number(ride.durationHours || 0), 0);
      const capacityHours = Math.max(1, rangeDayCount * 12);
      return {
        vehicle: vehicle.name,
        hub: vehicle.hubName,
        status: vehicle.retired ? "Retired" : vehicle.maintenance ? "Maintenance" : vehicle.available ? "Available" : "Unavailable",
        bookings: bookings.length,
        bookedHours,
        utilisation: Math.min(100, Math.round((bookedHours / capacityHours) * 100)),
      };
    }), [vehicles, filteredRides, rangeDayCount, hubFilter]);

  const bookingsRows = useMemo(
    () =>
      filteredRides.map((ride) => ({
        id: ride.id || ride._id,
        pickupDate: ride.pickupDate || "—",
        customer: ride.customerName || ride.customerEmail || "Rider",
        vehicle: ride.vehicle?.name || "Vehicle",
        hub: ride.hubName || ride.vehicle?.hubName || "—",
        status: ride.status || "Pending",
        paymentStatus: ride.paymentStatus || "Paid",
        totalPaid: Number(ride.totalPaid || 0),
      })),
    [filteredRides]
  );

  const customerRows = useMemo(() => {
    const rows = new Map();
    users.forEach((user) => {
      rows.set(user.id, {
        id: user.id,
        name: user.name || "Rider",
        email: user.email || "",
        kyc: user.kycStatus || "pending",
        bookings: 0,
        paid: 0,
      });
    });
    filteredRides.forEach((ride) => {
      const rider = users.find((user) =>
        (ride.customerId && ride.customerId === user.id) ||
        (ride.customerEmail && ride.customerEmail.toLowerCase() === String(user.email || "").toLowerCase()) ||
        (ride.customerName && ride.customerName.toLowerCase() === String(user.name || "").toLowerCase())
      );
      const key = rider?.id || ride.customerEmail || ride.customerName || "Guest";
      const row = rows.get(key) || {
        id: key,
        name: ride.customerName || "Guest",
        email: ride.customerEmail || "",
        kyc: rider?.kycStatus || "Unknown",
        bookings: 0,
        paid: 0,
      };
      row.bookings += 1;
      row.paid += ["Paid", "Partially Refunded", "Refunded"].includes(ride.paymentStatus || "Paid")
        ? Math.max(0, Number(ride.totalPaid || 0) - Number(ride.paymentRefundedAmount || 0) - Number(ride.depositSettlementRefunded || 0))
        : 0;
      rows.set(key, row);
    });
    return [...rows.values()];
  }, [users, filteredRides]);

  const exportActiveReport = () => {
    if (activeReport === "Revenue Report") {
      downloadCsv(
        "motoride-revenue-report.csv",
        ["Date", "Booking", "Vehicle", "Status", "Rental", "Late fees", "Damage charges", "Collected", "Refunds", "Net revenue"],
        revenueRows.map((row) => [row.date, row.booking, row.vehicle, row.status, row.rental, row.late, row.damage, row.collected, row.refunds, row.netRevenue])
      );
    } else if (activeReport === "Bookings Report") {
      downloadCsv(
        "motoride-bookings-report.csv",
        ["Booking ID", "Pickup Date", "Customer", "Vehicle", "Hub", "Status", "Payment Status", "Total Paid"],
        bookingsRows.map((row) => [row.id, row.pickupDate, row.customer, row.vehicle, row.hub, row.status, row.paymentStatus, row.totalPaid])
      );
    } else if (activeReport === "Fleet Utilisation Report") {
      downloadCsv(
        "motoride-fleet-utilisation.csv",
        ["Vehicle", "Hub", "Status", "Bookings", "Booked hours", "Utilisation percent"],
        fleetRows.map((row) => [row.vehicle, row.hub, row.status, row.bookings, row.bookedHours, row.utilisation])
      );
    } else {
      downloadCsv(
        "motoride-customer-report.csv",
        ["Customer ID", "Name", "Email", "KYC status", "Bookings", "Net paid"],
        customerRows.map((row) => [row.id, row.name, row.email, row.kyc, row.bookings, row.paid])
      );
    }
    recordAdminAudit({
      actor: staffUser?.name || "System Admin",
      category: "Reports",
      action: `Exported ${activeReport} CSV`,
      details: `Filters: ${statusFilter} status · ${hubFilter} hub`,
    });
  };

  const handlePrintReport = () => {
    recordAdminAudit({
      actor: staffUser?.name || "System Admin",
      category: "Reports",
      action: `Printed ${activeReport}`,
      details: `Filters: ${statusFilter} status · ${hubFilter} hub`,
    });
    window.print();
  };

  const totals = revenueRows.reduce((summary, row) => ({
    collected: summary.collected + row.collected,
    refunds: summary.refunds + row.refunds,
    revenue: summary.revenue + row.netRevenue,
  }), { collected: 0, refunds: 0, revenue: 0 });

  return (
    <div className="mra-stack">
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2 className="mr-adm-panel-title">Reports &amp; Export</h2>
            <p className="mr-adm-table-sub">Filter currently loaded records by date, status, or hub and export CSV or print.</p>
          </div>
          <div className="mra-date-range" style={{ flexWrap: "wrap" }}>
            <label className="mra-field"><span>From</span><input type="date" value={fromDate} max={untilDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
            <label className="mra-field"><span>To</span><input type="date" value={untilDate} min={fromDate || undefined} onChange={(event) => setUntilDate(event.target.value)} /></label>
            <label className="mra-field">
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {BOOKING_STATUSES.map((status) => (
                  <option key={status} value={status}>{status === "All" ? "All Statuses" : status}</option>
                ))}
              </select>
            </label>
            <label className="mra-field">
              <span>Hub</span>
              <select value={hubFilter} onChange={(event) => setHubFilter(event.target.value)}>
                {hubOptions.map((hub) => (
                  <option key={hub} value={hub}>{hub === "All" ? "All Hubs" : hub}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="mra-report-tabs" role="tablist" aria-label="Report type">
          {REPORTS.map((report) => <button key={report} type="button" role="tab" aria-selected={activeReport === report} className={activeReport === report ? "is-active" : ""} onClick={() => setActiveReport(report)}>{report}</button>)}
        </div>
        <div className="mra-report-heading">
          <h3>{activeReport}</h3>
          <div className="mra-actions mra-no-print">
            <button type="button" className="mr-adm-btn-secondary" onClick={handlePrintReport}>Print</button>
            <button type="button" className="mr-adm-export-btn" onClick={exportActiveReport}>Export CSV</button>
          </div>
        </div>

        {activeReport === "Revenue Report" && (
          <>
            <div className="mra-summary-grid">
              <article><span>Collected</span><strong>{amount(totals.collected)}</strong></article>
              <article><span>Refunded</span><strong>{amount(totals.refunds)}</strong></article>
              <article><span>Net rental revenue</span><strong>{amount(totals.revenue)}</strong></article>
            </div>
            <div className="mr-adm-table-wrap"><table className="mr-adm-table">
              <thead><tr><th>DATE / BOOKING</th><th>VEHICLE</th><th>STATUS</th><th>COLLECTED</th><th>REFUNDS</th><th>NET REVENUE</th></tr></thead>
              <tbody>{revenueRows.length ? revenueRows.map((row) => <tr key={row.booking}><td>{row.date}<div className="mr-adm-booking-id">{row.booking}</div></td><td>{row.vehicle}</td><td>{row.status}</td><td>{amount(row.collected)}</td><td>{amount(row.refunds)}</td><td>{amount(row.netRevenue)}</td></tr>) : <tr><td className="mr-adm-empty-row" colSpan={6}>No bookings match the active filters.</td></tr>}</tbody>
            </table></div>
          </>
        )}
        {activeReport === "Bookings Report" && (
          <div className="mr-adm-table-wrap"><table className="mr-adm-table">
            <thead><tr><th>BOOKING ID</th><th>PICKUP DATE</th><th>CUSTOMER</th><th>VEHICLE / HUB</th><th>STATUS</th><th>PAYMENT</th><th>TOTAL PAID</th></tr></thead>
            <tbody>{bookingsRows.length ? bookingsRows.map((row) => <tr key={row.id}><td><div className="mr-adm-booking-id">{row.id}</div></td><td>{row.pickupDate}</td><td>{row.customer}</td><td>{row.vehicle}<div className="mr-adm-booking-id">{row.hub}</div></td><td>{row.status}</td><td>{row.paymentStatus}</td><td>{amount(row.totalPaid)}</td></tr>) : <tr><td className="mr-adm-empty-row" colSpan={7}>No bookings match the active filters.</td></tr>}</tbody>
          </table></div>
        )}
        {activeReport === "Fleet Utilisation Report" && (
          <>
            <p className="mr-adm-table-sub">Utilisation uses a 12-hour daily operating capacity across {rangeDayCount} day(s).</p>
            <div className="mr-adm-table-wrap"><table className="mr-adm-table">
              <thead><tr><th>VEHICLE / HUB</th><th>STATUS</th><th>BOOKINGS</th><th>BOOKED HOURS</th><th>UTILISATION</th></tr></thead>
              <tbody>{fleetRows.length ? fleetRows.map((row) => <tr key={row.vehicle}><td>{row.vehicle}<div className="mr-adm-booking-id">{row.hub}</div></td><td>{row.status}</td><td>{row.bookings}</td><td>{row.bookedHours}</td><td><strong>{row.utilisation}%</strong><div className="mra-util-track"><span style={{ width: `${row.utilisation}%` }} /></div></td></tr>) : <tr><td className="mr-adm-empty-row" colSpan={5}>No vehicles match the active hub filter.</td></tr>}</tbody>
            </table></div>
          </>
        )}
        {activeReport === "Customer Report" && (
          <div className="mr-adm-table-wrap"><table className="mr-adm-table">
            <thead><tr><th>CUSTOMER</th><th>EMAIL</th><th>KYC</th><th>BOOKINGS</th><th>NET PAID</th></tr></thead>
            <tbody>{customerRows.length ? customerRows.map((row) => <tr key={row.id}><td>{row.name}</td><td>{row.email || "—"}</td><td>{row.kyc}</td><td>{row.bookings}</td><td>{amount(row.paid)}</td></tr>) : <tr><td className="mr-adm-empty-row" colSpan={5}>No customers match the active filters.</td></tr>}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
