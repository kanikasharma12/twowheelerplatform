/**
 * Interactive rental duration selector supporting PRD 5.1 preset slabs (1h to 24h),
 * custom hour inputs, helmet selection, and live tiered base fare calculation.
 */
import { PRICING_SLABS } from "../../data/mockVehicles";
import { calculateBaseRental, getTieredRateComparison } from "../../utils/pricing";

export default function SlotDurationPicker({
  vehicle,
  durationHours = 3,
  onChangeHours,
  setDurationHours,
  helmetCount,
  setHelmetCount,
}) {
  const handleHoursChange = onChangeHours || setDurationHours || (() => {});
  const baseFare = calculateBaseRental(vehicle, durationHours);
  const tierStats = getTieredRateComparison(vehicle, durationHours);

  return (
    <div
      style={{
        padding: "1.25rem",
        border: "1px solid #e2e8f0",
        borderRadius: "10px",
        backgroundColor: "#ffffff",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", flexWrap: "wrap", gap: "0.5rem" }}>
        <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#0f172a" }}>
          Select Rental Duration
        </h2>
        <span style={{ fontSize: "0.78rem", color: "#16A34A", fontWeight: "600" }}>
          Effective: Rs. {tierStats.effectivePerHour}/hr
          {tierStats.savings > 0 ? ` (Save Rs. ${tierStats.savings})` : ""}
        </span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
        {PRICING_SLABS.map((slab) => {
          const active = Number(durationHours) === slab.hours;
          const slabPrice = calculateBaseRental(vehicle, slab.hours);
          return (
            <button
              key={slab.hours}
              type="button"
              onClick={() => handleHoursChange(slab.hours)}
              style={{
                padding: "0.42rem 0.72rem",
                borderRadius: "6px",
                border: active ? "1px solid #16A34A" : "1px solid #cbd5e1",
                backgroundColor: active ? "#16A34A" : "#ffffff",
                color: active ? "#ffffff" : "#334155",
                fontWeight: active ? "600" : "500",
                cursor: "pointer",
                fontSize: "0.82rem",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                lineHeight: 1.2,
              }}
            >
              <span>{slab.hours}h</span>
              <span style={{ fontSize: "0.72rem", opacity: active ? 0.92 : 0.72 }}>
                Rs.{slabPrice}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem", marginBottom: "1rem" }}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
            fontSize: "0.9rem",
            color: "#334155",
          }}
        >
          <span>Custom Hours (1 - 720)</span>
          <input
            type="number"
            min="1"
            max="720"
            value={durationHours}
            onChange={(e) => handleHoursChange(Math.max(1, Math.min(720, Number(e.target.value) || 1)))}
            style={{
              width: "80px",
              padding: "0.4rem 0.5rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
            }}
          />
        </label>

        {typeof setHelmetCount === "function" && (
          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
              fontSize: "0.9rem",
              color: "#334155",
            }}
          >
            <span>Helmets (Rs. 25/helmet)</span>
            <select
              value={helmetCount ?? 1}
              onChange={(e) => setHelmetCount(Number(e.target.value))}
              style={{
                width: "95px",
                padding: "0.4rem 0.5rem",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
              }}
            >
              <option value={0}>0</option>
              <option value={1}>1 Helmet</option>
              <option value={2}>2 Helmets</option>
            </select>
          </label>
        )}
      </div>

      <div
        style={{
          paddingTop: "0.85rem",
          borderTop: "1px solid #f1f5f9",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: "0.9rem", color: "#64748b" }}>
          Tiered Base Rental ({durationHours}h)
        </span>
        <strong style={{ fontSize: "1.15rem", color: "#16A34A" }}>Rs. {baseFare}</strong>
      </div>
    </div>
  );
}
