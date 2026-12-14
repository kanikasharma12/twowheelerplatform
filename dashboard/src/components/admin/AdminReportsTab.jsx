import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const REPORTS = ["Revenue Report", "Fleet Utilisation Report", "Customer Report"];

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
  const { users } = useAuth();
  const { rides, vehicles } = useBooking();
  const [activeReport, setActiveReport] = useState(REPORTS[0]);
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");

  const filteredRides = useMemo(
    () => rides.filter((ride) => inRange(ride.pickupDate, fromDate, untilDate)),
    [rides, fromDate, untilDate]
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

  const fleetRows = useMemo(() => vehicles.map((vehicle) => {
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
  }), [vehicles, filteredRides, rangeDayCount]);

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
    if (activeReport === REPORTS[0]) {
      downloadCsv("motoride-revenue-report.csv",
        ["Date", "Booking", "Vehicle", "Status", "Rental", "Late fees", "Damage charges", "Collected", "Refunds", "Net revenue"],
        revenueRows.map((row) => [row.date, row.booking, row.vehicle, row.status, row.rental, row.late, row.damage, row.collected, row.refunds, row.netRevenue])
      );
    } else if (activeReport === REPORTS[1]) {
      downloadCsv("motoride-fleet-utilisation.csv",
        ["Vehicle", "Hub", "Status", "Bookings", "Booked hours", "Utilisation percent"],
        fleetRows.map((row) => [row.vehicle, row.hub, row.status, row.bookings, row.bookedHours, row.utilisation])
      );
    } else {
      downloadCsv("motoride-customer-report.csv",
        ["Customer ID", "Name", "Email", "KYC status", "Bookings", "Net paid"],
        customerRows.map((row) => [row.id, row.name, row.email, row.kyc, row.bookings, row.paid])
      );
    }
  };

  const totals = revenueRows.reduce((summary, row) => ({
    collected: summary.collected + row.collected,
    refunds: summary.refunds + row.refunds,
    revenue: summary.revenue + row.netRevenue,
  }), { collected: 0, refunds: 0, revenue: 0 });

  return (
    <div className="mra-stack">
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head">
          <div>
            <h2 className="mr-adm-panel-title">Reports & analytics</h2>
            <p className="mr-adm-table-sub">Filter report data by booking pickup date. Leave dates blank to include all records.</p>
          </div>
          <div className="mra-date-range">
            <label className="mra-field"><span>From</span><input type="date" value={fromDate} max={untilDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
            <label className="mra-field"><span>To</span><input type="date" value={untilDate} min={fromDate || undefined} onChange={(event) => setUntilDate(event.target.value)} /></label>
          </div>
        </div>
        <div className="mra-report-tabs" role="tablist" aria-label="Report type">
          {REPORTS.map((report) => <button key={report} type="button" role="tab" aria-selected={activeReport === report} className={activeReport === report ? "is-active" : ""} onClick={() => setActiveReport(report)}>{report}</button>)}
        </div>
        <div className="mra-report-heading">
          <h3>{activeReport}</h3>
          <button type="button" className="mr-adm-export-btn" onClick={exportActiveReport}>Export CSV</button>
        </div>

        {activeReport === REPORTS[0] && (
          <>
            <div className="mra-summary-grid">
              <article><span>Collected</span><strong>{amount(totals.collected)}</strong></article>
              <article><span>Refunded</span><strong>{amount(totals.refunds)}</strong></article>
              <article><span>Net rental revenue</span><strong>{amount(totals.revenue)}</strong></article>
            </div>
            <div className="mr-adm-table-wrap"><table className="mr-adm-table">
              <thead><tr><th>DATE / BOOKING</th><th>VEHICLE</th><th>STATUS</th><th>COLLECTED</th><th>REFUNDS</th><th>NET REVENUE</th></tr></thead>
              <tbody>{revenueRows.length ? revenueRows.map((row) => <tr key={row.booking}><td>{row.date}<div className="mr-adm-booking-id">{row.booking}</div></td><td>{row.vehicle}</td><td>{row.status}</td><td>{amount(row.collected)}</td><td>{amount(row.refunds)}</td><td>{amount(row.netRevenue)}</td></tr>) : <tr><td className="mr-adm-empty-row" colSpan={6}>No bookings in this date range.</td></tr>}</tbody>
            </table></div>
          </>
        )}
        {activeReport === REPORTS[1] && (
          <>
            <p className="mr-adm-table-sub">Utilisation uses a 12-hour daily operating capacity across {rangeDayCount} day(s).</p>
            <div className="mr-adm-table-wrap"><table className="mr-adm-table">
              <thead><tr><th>VEHICLE / HUB</th><th>STATUS</th><th>BOOKINGS</th><th>BOOKED HOURS</th><th>UTILISATION</th></tr></thead>
              <tbody>{fleetRows.map((row) => <tr key={row.vehicle}><td>{row.vehicle}<div className="mr-adm-booking-id">{row.hub}</div></td><td>{row.status}</td><td>{row.bookings}</td><td>{row.bookedHours}</td><td><strong>{row.utilisation}%</strong><div className="mra-util-track"><span style={{ width: `${row.utilisation}%` }} /></div></td></tr>)}</tbody>
            </table></div>
          </>
        )}
        {activeReport === REPORTS[2] && (
          <div className="mr-adm-table-wrap"><table className="mr-adm-table">
            <thead><tr><th>CUSTOMER</th><th>EMAIL</th><th>KYC</th><th>BOOKINGS</th><th>NET PAID</th></tr></thead>
            <tbody>{customerRows.length ? customerRows.map((row) => <tr key={row.id}><td>{row.name}</td><td>{row.email || "—"}</td><td>{row.kyc}</td><td>{row.bookings}</td><td>{amount(row.paid)}</td></tr>) : <tr><td className="mr-adm-empty-row" colSpan={5}>No customers in this date range.</td></tr>}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
