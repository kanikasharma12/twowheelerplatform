import { useMemo, useState } from "react";

function formatShortDateLabel(isoDate) {
  if (!isoDate) return "—";
  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(String(isoDate)) ? `${isoDate}T00:00:00` : isoDate
  );
  if (Number.isNaN(parsed.getTime())) return String(isoDate).slice(0, 10);
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function getRideDateKey(ride) {
  const raw = ride?.pickupDate || ride?.createdAtIso || ride?.createdAt || "";
  if (!raw) return "";
  const str = String(raw);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return "";
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildSmoothLinePath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    path += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return path;
}

function buildSmoothAreaPath(points, baselineY) {
  if (!points.length) return "";
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x - 16} ${baselineY} L ${p.x - 16} ${p.y} L ${p.x + 16} ${p.y} L ${p.x + 16} ${baselineY} Z`;
  }
  const line = buildSmoothLinePath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`;
}

export default function AdminOverviewCharts({
  scopedRides = [],
  activeFleet = [],
  periodScopeLabel = "all time",
}) {
  const [trendMode, setTrendMode] = useState("daily");
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [breakdownMode, setBreakdownMode] = useState("bookings");
  const [hoveredSliceIdx, setHoveredSliceIdx] = useState(null);
  const [pinnedSliceIdx, setPinnedSliceIdx] = useState(null);

  const dailySeries = useMemo(() => {
    const byDate = new Map();
    for (const ride of scopedRides) {
      const key = getRideDateKey(ride);
      if (!key) continue;
      const isPaid =
        ride.status !== "Pending Payment" &&
        ["Paid", "Partially Refunded", "Refunded"].includes(ride.paymentStatus);
      const paid = isPaid ? Number(ride.paidAmount ?? ride.totalPaid ?? 0) : 0;
      const refunds =
        Number(ride.paymentRefundedAmount || 0) + Number(ride.depositSettlementRefunded || 0);
      const collected = isPaid ? Math.max(0, paid - refunds) : 0;
      const netRental =
        isPaid && ride.status !== "Cancelled"
          ? Math.max(
              0,
              Math.max(0, paid - Number(ride.securityDeposit || 0)) +
                Number(ride.lateFee || 0) +
                Number(ride.damageDeduction || 0) -
                Number(ride.paymentRefundedAmount || 0)
            )
          : 0;

      const current = byDate.get(key) || {
        dateKey: key,
        label: formatShortDateLabel(key),
        collected: 0,
        netRental: 0,
        count: 0,
      };
      current.collected += collected;
      current.netRental += netRental;
      current.count += 1;
      byDate.set(key, current);
    }

    return Array.from(byDate.values())
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .slice(-10);
  }, [scopedRides]);

  const chartSeries = useMemo(() => {
    if (trendMode === "daily") return dailySeries;
    return dailySeries.reduce((acc, item) => {
      const prev = acc[acc.length - 1];
      acc.push({
        ...item,
        collected: (prev ? prev.collected : 0) + item.collected,
        netRental: (prev ? prev.netRental : 0) + item.netRental,
        count: (prev ? prev.count : 0) + item.count,
      });
      return acc;
    }, []);
  }, [dailySeries, trendMode]);

  const maxRevenue = useMemo(() => {
    const maxVal = chartSeries.reduce(
      (max, item) => Math.max(max, item.collected, item.netRental),
      0
    );
    return maxVal > 0 ? Math.ceil(maxVal / 500) * 500 : 1000;
  }, [chartSeries]);

  const chartGeometry = useMemo(() => {
    const left = 52;
    const right = 516;
    const top = 22;
    const bottom = 158;
    const width = right - left;
    const height = bottom - top;
    const count = chartSeries.length;

    const collectedPts = chartSeries.map((item, idx) => {
      const x = count === 1 ? (left + right) / 2 : left + (idx / (count - 1)) * width;
      const y = bottom - (item.collected / maxRevenue) * height;
      return { x, y, ...item };
    });

    const netPts = chartSeries.map((item, idx) => {
      const x = count === 1 ? (left + right) / 2 : left + (idx / (count - 1)) * width;
      const y = bottom - (item.netRental / maxRevenue) * height;
      return { x, y, ...item };
    });

    return {
      left,
      right,
      top,
      bottom,
      height,
      collectedPts,
      netPts,
      collectedLine: buildSmoothLinePath(collectedPts),
      collectedArea: buildSmoothAreaPath(collectedPts, bottom),
      netLine: buildSmoothLinePath(netPts),
      netArea: buildSmoothAreaPath(netPts, bottom),
    };
  }, [chartSeries, maxRevenue]);

  const bookingSlices = useMemo(() => {
    const counts = {
      active: 0,
      confirmed: 0,
      completed: 0,
      pending: 0,
      cancelled: 0,
    };
    for (const r of scopedRides) {
      if (r.status === "Active" || r.status === "Overdue") counts.active += 1;
      else if (r.status === "Confirmed") counts.confirmed += 1;
      else if (r.status === "Completed") counts.completed += 1;
      else if (r.status === "Pending Payment") counts.pending += 1;
      else if (r.status === "Cancelled") counts.cancelled += 1;
    }
    return [
      { label: "Completed", value: counts.completed, color: "#16a34a" },
      { label: "Active / Overdue", value: counts.active, color: "#d97706" },
      { label: "Confirmed", value: counts.confirmed, color: "#0284c7" },
      { label: "Pending Payment", value: counts.pending, color: "#64748b" },
      { label: "Cancelled", value: counts.cancelled, color: "#dc2626" },
    ];
  }, [scopedRides]);

  const fleetSlices = useMemo(() => {
    let ready = 0;
    let inUse = 0;
    let maintenance = 0;
    for (const v of activeFleet) {
      if (v.maintenance) maintenance += 1;
      else if (v.available) ready += 1;
      else inUse += 1;
    }
    return [
      { label: "Ready", value: ready, color: "#16a34a" },
      { label: "Booked / On Trip", value: inUse, color: "#0284c7" },
      { label: "Maintenance", value: maintenance, color: "#d97706" },
    ];
  }, [activeFleet]);

  const activeSlices = breakdownMode === "fleet" ? fleetSlices : bookingSlices;
  const totalSliceCount = activeSlices.reduce((sum, s) => sum + s.value, 0);

  const donutSegments = useMemo(() => {
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    const nonZero = activeSlices.filter((s) => s.value > 0);
    const gap = nonZero.length > 1 ? 3 : 0;
    let offset = 0;
    return nonZero.map((s) => {
      const ratio = totalSliceCount > 0 ? s.value / totalSliceCount : 0;
      const rawDash = ratio * circumference;
      const dash = Math.max(2, rawDash - gap);
      const seg = {
        ...s,
        pct: Math.round(ratio * 100),
        dashArray: `${dash} ${circumference - dash}`,
        dashOffset: -offset,
      };
      offset += rawDash;
      return seg;
    });
  }, [activeSlices, totalSliceCount]);

  const effectiveSliceIdx = hoveredSliceIdx !== null ? hoveredSliceIdx : pinnedSliceIdx;
  const activeSliceInfo =
    effectiveSliceIdx !== null && donutSegments[effectiveSliceIdx]
      ? donutSegments[effectiveSliceIdx]
      : null;

  const activePoint =
    hoveredIdx !== null && chartSeries[hoveredIdx]
      ? chartSeries[hoveredIdx]
      : null;

  return (
    <div className="mr-adm-charts-grid">
      {/* 1) Revenue & Collected Trend (Area + Line) */}
      <section className="mr-adm-panel" aria-label="Revenue and Collected Trend">
        <div className="mr-adm-panel-head" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
          <div>
            <h2 className="mr-adm-panel-title">Revenue &amp; Collected Trend</h2>
            <p className="mr-adm-table-sub" style={{ margin: "0.15rem 0 0" }}>
              {trendMode === "cumulative" ? "Cumulative" : "Daily"} collected vs net rental ({periodScopeLabel})
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <div className="mr-adm-chart-legend-inline">
              <span className="mr-adm-legend-item">
                <span className="mr-adm-legend-dot" style={{ background: "#16a34a" }} />
                Collected
              </span>
              <span className="mr-adm-legend-item">
                <span className="mr-adm-legend-dot" style={{ background: "#0284c7" }} />
                Net Rental
              </span>
            </div>
            <div className="mr-adm-seg-toggle" role="tablist" aria-label="Revenue trend mode">
              <button
                type="button"
                role="tab"
                aria-selected={trendMode === "daily"}
                className={`mr-adm-seg-btn${trendMode === "daily" ? " is-active" : ""}`}
                onClick={() => {
                  setTrendMode("daily");
                  setHoveredIdx(null);
                }}
              >
                Daily
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={trendMode === "cumulative"}
                className={`mr-adm-seg-btn${trendMode === "cumulative" ? " is-active" : ""}`}
                onClick={() => {
                  setTrendMode("cumulative");
                  setHoveredIdx(null);
                }}
              >
                Cumulative
              </button>
            </div>
          </div>
        </div>

        {chartSeries.length === 0 ? (
          <div className="mr-adm-chart-empty">
            No booking revenue records for {periodScopeLabel}.
          </div>
        ) : (
          <div className="mr-adm-chart-wrap" onMouseLeave={() => setHoveredIdx(null)}>
            <div className="mr-adm-chart-tooltip" role="status">
              {activePoint ? (
                <>
                  <strong>{activePoint.label}</strong> ({activePoint.count} booking
                  {activePoint.count === 1 ? "" : "s"}) · Collected:{" "}
                  <strong>₹{activePoint.collected.toLocaleString("en-IN")}</strong> · Net Rental:{" "}
                  <strong>₹{activePoint.netRental.toLocaleString("en-IN")}</strong>
                </>
              ) : (
                <span style={{ color: "#475569" }}>
                  Hover over any date point to inspect {trendMode} Collected &amp; Net Rental values.
                </span>
              )}
            </div>
            <svg
              viewBox="0 0 540 192"
              className="mr-adm-bar-svg"
              role="img"
              aria-label="Area and line chart of collected and net rental revenue"
            >
              <defs>
                <linearGradient id="mrColAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#16a34a" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#16a34a" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="mrNetAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((tick) => {
                const y = chartGeometry.bottom - tick * chartGeometry.height;
                const val = Math.round(maxRevenue * tick);
                return (
                  <g key={tick}>
                    <line
                      x1={chartGeometry.left}
                      y1={y}
                      x2={chartGeometry.right}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={tick === 0 ? undefined : "3 3"}
                    />
                    <text x={chartGeometry.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                      ₹{val >= 1000 ? `${(val / 1000).toFixed(1).replace(/\.0$/, "")}k` : val}
                    </text>
                  </g>
                );
              })}

              <path d={chartGeometry.collectedArea} fill="url(#mrColAreaGrad)" />
              <path d={chartGeometry.netArea} fill="url(#mrNetAreaGrad)" />
              <path
                d={chartGeometry.collectedLine}
                fill="none"
                stroke="#16a34a"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={chartGeometry.netLine}
                fill="none"
                stroke="#0284c7"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {chartGeometry.collectedPts.map((pt, idx) => {
                const netPt = chartGeometry.netPts[idx];
                const isHovered = hoveredIdx === idx;
                const hitWidth =
                  chartSeries.length > 1
                    ? Math.max(24, (chartGeometry.right - chartGeometry.left) / chartSeries.length)
                    : 80;
                return (
                  <g
                    key={pt.dateKey}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    style={{ cursor: "pointer" }}
                  >
                    {isHovered && (
                      <line
                        x1={pt.x}
                        y1={chartGeometry.top}
                        x2={pt.x}
                        y2={chartGeometry.bottom}
                        stroke="#94a3b8"
                        strokeDasharray="3 3"
                      />
                    )}
                    <rect
                      x={pt.x - hitWidth / 2}
                      y={chartGeometry.top - 6}
                      width={hitWidth}
                      height={chartGeometry.height + 30}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 5.5 : 3.5}
                      fill="#16a34a"
                      stroke="#ffffff"
                      strokeWidth="1.8"
                    />
                    <circle
                      cx={netPt.x}
                      cy={netPt.y}
                      r={isHovered ? 5.5 : 3.5}
                      fill="#0284c7"
                      stroke="#ffffff"
                      strokeWidth="1.8"
                    />
                    <text
                      x={pt.x}
                      y="177"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isHovered ? "700" : "500"}
                      fill={isHovered ? "#0f172a" : "#64748b"}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* 2) Booking & Fleet Status Breakdown */}
      <section className="mr-adm-panel" aria-label="Booking and Fleet Breakdown">
        <div className="mr-adm-panel-head">
          <div>
            <h2 className="mr-adm-panel-title">Status Breakdown</h2>
            <p className="mr-adm-table-sub" style={{ margin: "0.15rem 0 0" }}>
              {breakdownMode === "fleet"
                ? `${activeFleet.length} active fleet vehicles`
                : `${scopedRides.length} bookings (${periodScopeLabel})`}
            </p>
          </div>
          <div className="mr-adm-seg-toggle" role="tablist" aria-label="Breakdown type">
            <button
              type="button"
              role="tab"
              aria-selected={breakdownMode === "bookings"}
              className={`mr-adm-seg-btn${breakdownMode === "bookings" ? " is-active" : ""}`}
              onClick={() => {
                setBreakdownMode("bookings");
                setHoveredSliceIdx(null);
                setPinnedSliceIdx(null);
              }}
            >
              Bookings
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={breakdownMode === "fleet"}
              className={`mr-adm-seg-btn${breakdownMode === "fleet" ? " is-active" : ""}`}
              onClick={() => {
                setBreakdownMode("fleet");
                setHoveredSliceIdx(null);
                setPinnedSliceIdx(null);
              }}
            >
              Fleet
            </button>
          </div>
        </div>

        {totalSliceCount === 0 ? (
          <div className="mr-adm-chart-empty">
            No {breakdownMode} records available for {periodScopeLabel}.
          </div>
        ) : (
          <div
            className="mr-adm-donut-section"
            onMouseLeave={() => setHoveredSliceIdx(null)}
          >
            <div className="mr-adm-donut-layout">
              <div className="mr-adm-donut-wrap">
                {activeSliceInfo && (
                  <div className="mr-adm-donut-tooltip" role="status">
                    <span
                      className="mr-adm-legend-dot"
                      style={{ background: activeSliceInfo.color }}
                    />
                    <span>
                      {activeSliceInfo.label}:{" "}
                      <strong>
                        {activeSliceInfo.value} ({activeSliceInfo.pct}%)
                      </strong>
                    </span>
                  </div>
                )}
                <svg
                  viewBox="0 0 140 140"
                  className="mr-adm-donut-svg"
                  role="img"
                  aria-label="Status distribution donut chart"
                >
                  <circle
                    cx="70"
                    cy="70"
                    r="50"
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="17"
                  />
                  {donutSegments.map((seg, idx) => {
                    const isFocused = effectiveSliceIdx === idx;
                    return (
                      <circle
                        key={seg.label}
                        cx="70"
                        cy="70"
                        r="50"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isFocused ? "21" : "17"}
                        opacity={effectiveSliceIdx !== null && !isFocused ? 0.38 : 1}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        transform="rotate(-90 70 70)"
                        style={{
                          cursor: "pointer",
                          transition: "stroke-width 0.16s ease, opacity 0.16s ease",
                        }}
                        onMouseEnter={() => setHoveredSliceIdx(idx)}
                        onClick={() =>
                          setPinnedSliceIdx((prev) => (prev === idx ? null : idx))
                        }
                      />
                    );
                  })}
                </svg>
                <div className="mr-adm-donut-center">
                  <strong>{activeSliceInfo ? activeSliceInfo.value : totalSliceCount}</strong>
                  <span>
                    {activeSliceInfo
                      ? activeSliceInfo.label
                      : breakdownMode === "fleet"
                      ? "Active Fleet"
                      : "Total Bookings"}
                  </span>
                </div>
              </div>

              <div className="mr-adm-donut-legend">
                {activeSlices.map((item) => {
                  const pct =
                    totalSliceCount > 0 ? Math.round((item.value / totalSliceCount) * 100) : 0;
                  const segIndex = donutSegments.findIndex((s) => s.label === item.label);
                  const isHighlighted =
                    effectiveSliceIdx !== null && effectiveSliceIdx === segIndex;
                  return (
                    <div
                      key={item.label}
                      className={`mr-adm-donut-legend-card${
                        isHighlighted ? " is-highlighted" : ""
                      }`}
                      onMouseEnter={() => segIndex >= 0 && setHoveredSliceIdx(segIndex)}
                      onClick={() =>
                        segIndex >= 0 &&
                        setPinnedSliceIdx((prev) => (prev === segIndex ? null : segIndex))
                      }
                    >
                      <div className="mr-adm-donut-legend-top">
                        <span className="mr-adm-legend-item">
                          <span className="mr-adm-legend-dot" style={{ background: item.color }} />
                          <span>{item.label}</span>
                        </span>
                        <strong className="mr-adm-donut-val">
                          {item.value} <span className="mr-adm-donut-pct">({pct}%)</span>
                        </strong>
                      </div>
                      <div className="mr-adm-mini-track" aria-hidden="true">
                        <div
                          className="mr-adm-mini-fill"
                          style={{ width: `${pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mr-adm-chart-footer-note">
              <span className="mr-adm-live-dot" aria-hidden="true" />
              <span>Data auto-syncs real-time with booking engine</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
