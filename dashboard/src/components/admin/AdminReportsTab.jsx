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
const BOOKING_STATUSES = [
  "All",
  "Pending Payment",
  "Confirmed",
  "Active",
  "Completed",
  "Cancelled",
];
const PAGE_SIZES = [10, 25, 50];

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

export default function AdminReportsTab({ dateWindow = "all" }) {
  const { users, staffUser } = useAuth();
  const { rides, vehicles } = useBooking();
  const [activeReport, setActiveReport] = useState(REPORTS[0]);
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [hubFilter, setHubFilter] = useState("All");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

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
        let matchesWindow = true;
        if (dateWindow && dateWindow !== "all") {
          const rawDate = ride.pickupDate || ride.createdAtIso || ride.createdAt;
          if (!rawDate) {
            matchesWindow = false;
          } else {
            const parsed = new Date(
              /^\d{4}-\d{2}-\d{2}$/.test(String(rawDate)) ? `${rawDate}T00:00:00` : rawDate
            );
            if (!Number.isNaN(parsed.getTime())) {
              const now = new Date();
              const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
              if (dateWindow === "today") {
                matchesWindow =
                  parsed >= startOfToday && parsed < new Date(startOfToday.getTime() + 86400000);
              } else {
                const days = dateWindow === "7d" ? 7 : 30;
                matchesWindow = parsed >= new Date(startOfToday.getTime() - (days - 1) * 86400000);
              }
            } else {
              matchesWindow = false;
            }
          }
        }
        const matchesStatus =
          statusFilter === "All" ||
          String(ride.status || "").toLowerCase() === statusFilter.toLowerCase();
        const rideHub = ride.hubName || ride.vehicle?.hubName || "";
        const matchesHub = hubFilter === "All" || rideHub === hubFilter;
        return matchesDate && matchesWindow && matchesStatus && matchesHub;
      }),
    [rides, fromDate, untilDate, dateWindow, statusFilter, hubFilter]
  );
  const revenueRows = useMemo(() => filteredRides.map((ride) => {
    const isPaidBooking =
      ["Paid", "Partially Refunded", "Refunded"].includes(ride.paymentStatus) &&
      ride.status !== "Pending Payment";
    const paidAmount = isPaidBooking ? Number(ride.paidAmount ?? ride.totalPaid ?? 0) : 0;
    const rental = isPaidBooking
      ? Math.max(0, paidAmount - Number(ride.securityDeposit || 0))
      : 0;
    const manualRefunds = (ride.paymentRefunds || [])
      .filter((refund) => refund.type === "Manual")
      .reduce((total, refund) => total + Number(refund.amount || 0), 0);
    const rentalRefunds = Math.max(manualRefunds, Number(ride.paymentRefundedAmount || 0));
    const refunds = Number(ride.paymentRefundedAmount || 0) + Number(ride.depositSettlementRefunded || 0);
    const collected = isPaidBooking
      ? Math.max(0, paidAmount - refunds)
      : 0;
    return {
      date: ride.pickupDate,
      booking: ride.id,
      vehicle: ride.vehicle?.name || "Vehicle",
      status: ride.status,
      rental,
      late: isPaidBooking ? Number(ride.lateFee || 0) : 0,
      damage: isPaidBooking ? Number(ride.damageDeduction || 0) : 0,
      collected,
      refunds,
      netRevenue: !isPaidBooking || ride.status === "Cancelled"
        ? 0
        : Math.max(0, rental + Number(ride.lateFee || 0) + Number(ride.damageDeduction || 0) - rentalRefunds),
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
        id: vehicle.id || vehicle.name,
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
        paymentStatus: ride.paymentStatus || "Pending",
        totalPaid: Number(ride.paidAmount ?? ride.totalPaid ?? 0),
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
        ((ride.userId || ride.customerId) && (ride.userId || ride.customerId) === user.id) ||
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
      const isPaidCustomerRide =
        ["Paid", "Partially Refunded", "Refunded"].includes(ride.paymentStatus) &&
        ride.status !== "Pending Payment";
      row.paid += isPaidCustomerRide
        ? Math.max(
            0,
            Number(ride.paidAmount ?? ride.totalPaid ?? 0) -
              Number(ride.paymentRefundedAmount || 0) -
              Number(ride.depositSettlementRefunded || 0)
          )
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

  const activeRows =
    activeReport === "Revenue Report"
      ? revenueRows
      : activeReport === "Bookings Report"
      ? bookingsRows
      : activeReport === "Fleet Utilisation Report"
      ? fleetRows
      : customerRows;

  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startOffset = (safePage - 1) * pageSize;
  const pagedRevenueRows = revenueRows.slice(startOffset, startOffset + pageSize);
  const pagedBookingsRows = bookingsRows.slice(startOffset, startOffset + pageSize);
  const pagedFleetRows = fleetRows.slice(startOffset, startOffset + pageSize);
  const pagedCustomerRows = customerRows.slice(startOffset, startOffset + pageSize);
  const startIndex = activeRows.length === 0 ? 0 : startOffset + 1;
  const endIndex = Math.min(safePage * pageSize, activeRows.length);

  const statusPillClass = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "completed" || s === "available" || s === "verified") return "is-green";
    if (s === "cancelled" || s === "retired") return "is-slate";
    if (s === "overdue" || s === "rejected") return "is-red";
    return "is-amber";
  };

  return (
    <div className="mra-stack">
      <section className="mr-adm-panel">
        <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2 className="mr-adm-panel-title">Reports &amp; Export</h2>
            <p className="mr-adm-table-sub">Filter currently loaded records by date, status, or hub and export CSV or print.</p>
          </div>
          <div className="mra-date-range" style={{ flexWrap: "wrap" }}>
            <label className="mra-field">
              <span>From</span>
              <input
                type="date"
                value={fromDate}
                max={untilDate || undefined}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="mra-field">
              <span>To</span>
              <input
                type="date"
                value={untilDate}
                min={fromDate || undefined}
                onChange={(event) => {
                  setUntilDate(event.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="mra-field">
              <span>Status</span>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setCurrentPage(1);
                }}
              >
                {BOOKING_STATUSES.map((status) => (
                  <option key={status} value={status}>{status === "All" ? "All Statuses" : status}</option>
                ))}
              </select>
            </label>
            <label className="mra-field">
              <span>Hub</span>
              <select
                value={hubFilter}
                onChange={(event) => {
                  setHubFilter(event.target.value);
                  setCurrentPage(1);
                }}
              >
                {hubOptions.map((hub) => (
                  <option key={hub} value={hub}>{hub === "All" ? "All Hubs" : hub}</option>
                ))}
              </select>
            </label>
            <label className="mra-field mra-report-pagesize-field">
              <span>Rows</span>
              <select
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
            </label>
          </div>
        </div>
        <div className="mra-report-tabs" role="tablist" aria-label="Report type">
          {REPORTS.map((report) => (
            <button
              key={report}
              type="button"
              role="tab"
              aria-selected={activeReport === report}
              className={activeReport === report ? "is-active" : ""}
              onClick={() => {
                setActiveReport(report);
                setCurrentPage(1);
              }}
            >
              {report}
            </button>
          ))}
        </div>
        <div className="mra-report-heading">
          <h3>{activeReport}</h3>
          <div className="mra-actions mra-no-print">
            <button type="button" className="mr-adm-btn-secondary" onClick={handlePrintReport}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              <span>Print</span>
            </button>
            <button type="button" className="mr-adm-export-btn" onClick={exportActiveReport}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {activeReport === "Revenue Report" && (
          <>
            <div className="mra-summary-grid">
              <article className="mra-report-kpi">
                <div className="mra-report-kpi-top">
                  <span className="mra-report-kpi-ico is-green" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                  </span>
                  <span className="mra-report-kpi-label">Collected</span>
                </div>
                <strong className="mra-report-kpi-val">{amount(totals.collected)}</strong>
                <span className="mra-report-kpi-sub">{revenueRows.length} booking(s) in range</span>
              </article>

              <article className="mra-report-kpi">
                <div className="mra-report-kpi-top">
                  <span className="mra-report-kpi-ico is-amber" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="1 4 1 10 7 10" />
                      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                    </svg>
                  </span>
                  <span className="mra-report-kpi-label">Refunded</span>
                </div>
                <strong className="mra-report-kpi-val">{amount(totals.refunds)}</strong>
                <span className="mra-report-kpi-sub">Processed refunds &amp; deposits</span>
              </article>

              <article className="mra-report-kpi">
                <div className="mra-report-kpi-top">
                  <span className="mra-report-kpi-ico is-teal" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                      <polyline points="17 6 23 6 23 12" />
                    </svg>
                  </span>
                  <span className="mra-report-kpi-label">Net rental revenue</span>
                </div>
                <strong className="mra-report-kpi-val">{amount(totals.revenue)}</strong>
                <span className="mra-report-kpi-sub">After manual adjustments</span>
              </article>
            </div>

            <div className="mr-adm-table-wrap mr-adm-table-wrap--reports">
              <table className="mr-adm-table mr-adm-table--reports">
                <thead>
                  <tr>
                    <th>DATE / BOOKING</th>
                    <th>VEHICLE</th>
                    <th style={{ textAlign: "center" }}>STATUS</th>
                    <th className="mra-num-col">COLLECTED</th>
                    <th className="mra-num-col">REFUNDS</th>
                    <th className="mra-num-col">NET REVENUE</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRevenueRows.length ? (
                    pagedRevenueRows.map((row) => (
                      <tr key={row.booking}>
                        <td>
                          <span className="mra-nowrap-date">{row.date}</span>
                          <div className="mra-booking-mono-id" title={row.booking}>{row.booking}</div>
                        </td>
                        <td>{row.vehicle}</td>
                        <td style={{ textAlign: "center" }}>
                          <span className={`mr-adm-pill mra-report-pill ${statusPillClass(row.status)}`}>
                            {row.status}
                          </span>
                        </td>
                        <td className="mra-num-col">{amount(row.collected)}</td>
                        <td className="mra-num-col">{amount(row.refunds)}</td>
                        <td className="mra-num-col"><strong>{amount(row.netRevenue)}</strong></td>
                      </tr>
                    ))
                  ) : (
                    <tr><td className="mr-adm-empty-row" colSpan={6}>No bookings match the active filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeReport === "Bookings Report" && (
          <div className="mr-adm-table-wrap mr-adm-table-wrap--reports">
            <table className="mr-adm-table mr-adm-table--reports">
              <thead>
                <tr>
                  <th>BOOKING ID</th>
                  <th>PICKUP DATE</th>
                  <th>CUSTOMER</th>
                  <th>VEHICLE / HUB</th>
                  <th style={{ textAlign: "center" }}>STATUS</th>
                  <th style={{ textAlign: "center" }}>PAYMENT</th>
                  <th className="mra-num-col">TOTAL PAID</th>
                </tr>
              </thead>
              <tbody>
                {pagedBookingsRows.length ? (
                  pagedBookingsRows.map((row) => (
                    <tr key={row.id}>
                      <td><div className="mra-booking-mono-id" title={row.id}>{row.id}</div></td>
                      <td><span className="mra-nowrap-date">{row.pickupDate}</span></td>
                      <td>{row.customer}</td>
                      <td>
                        {row.vehicle}
                        <div className="mra-payment-sub">{row.hub}</div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <span className={`mr-adm-pill mra-report-pill ${statusPillClass(row.status)}`}>{row.status}</span>
                      </td>
                      <td style={{ textAlign: "center" }}>{row.paymentStatus}</td>
                      <td className="mra-num-col"><strong>{amount(row.totalPaid)}</strong></td>
                    </tr>
                  ))
                ) : (
                  <tr><td className="mr-adm-empty-row" colSpan={7}>No bookings match the active filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === "Fleet Utilisation Report" && (
          <>
            <p className="mr-adm-table-sub" style={{ marginBottom: "0.7rem" }}>
              Utilisation uses a 12-hour daily operating capacity across {rangeDayCount} day(s).
            </p>
            <div className="mr-adm-table-wrap mr-adm-table-wrap--reports">
              <table className="mr-adm-table mr-adm-table--reports">
                <thead>
                  <tr>
                    <th>VEHICLE / HUB</th>
                    <th style={{ textAlign: "center" }}>STATUS</th>
                    <th className="mra-num-col">BOOKINGS</th>
                    <th className="mra-num-col">BOOKED HOURS</th>
                    <th className="mra-num-col">UTILISATION</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedFleetRows.length ? (
                    pagedFleetRows.map((row) => (
                      <tr key={row.id || row.vehicle}>
                        <td>
                          {row.vehicle}
                          <div className="mra-payment-sub">{row.hub}</div>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span className={`mr-adm-pill mra-report-pill ${statusPillClass(row.status)}`}>{row.status}</span>
                        </td>
                        <td className="mra-num-col">{row.bookings}</td>
                        <td className="mra-num-col">{row.bookedHours}</td>
                        <td className="mra-num-col">
                          <div className="mra-util-cell">
                            <strong>{row.utilisation}%</strong>
                            <div className="mra-util-track"><span style={{ width: `${row.utilisation}%` }} /></div>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td className="mr-adm-empty-row" colSpan={5}>No vehicles match the active hub filter.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeReport === "Customer Report" && (
          <div className="mr-adm-table-wrap mr-adm-table-wrap--reports">
            <table className="mr-adm-table mr-adm-table--reports">
              <thead>
                <tr>
                  <th>CUSTOMER</th>
                  <th>EMAIL</th>
                  <th style={{ textAlign: "center" }}>KYC</th>
                  <th className="mra-num-col">BOOKINGS</th>
                  <th className="mra-num-col">NET PAID</th>
                </tr>
              </thead>
              <tbody>
                {pagedCustomerRows.length ? (
                  pagedCustomerRows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td>{row.email || "—"}</td>
                      <td style={{ textAlign: "center" }}>
                        <span className={`mr-adm-pill mra-report-pill ${statusPillClass(row.kyc)}`}>{row.kyc}</span>
                      </td>
                      <td className="mra-num-col">{row.bookings}</td>
                      <td className="mra-num-col"><strong>{amount(row.paid)}</strong></td>
                    </tr>
                  ))
                ) : (
                  <tr><td className="mr-adm-empty-row" colSpan={5}>No customers match the active filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeRows.length > 0 && (
          <div className="mra-pricing-pagination">
            <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
              Showing {startIndex}–{endIndex} of {activeRows.length} records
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
