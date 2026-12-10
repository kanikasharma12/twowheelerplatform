/**
 * Two-wheeler card displaying category, fuel type, hub availability for the selected
 * time window, tiered slot pricing, and quick navigation to vehicle details or checkout.
 */
import { useNavigate } from "react-router-dom";
import { useBooking } from "../../context/BookingContext";
import { calculateBaseRental, getTieredRateComparison } from "../../utils/pricing";
import { clampNotPastDate, getTodayLocalDateStr } from "../../utils/dateUtils";
import { handleVehicleImageError } from "../../utils/imageFallback";

export default function VehicleCard({ vehicle }) {
  const navigate = useNavigate();
  const booking = useBooking() || {};
  const todayDate = getTodayLocalDateStr();

  const durationHours = Number(booking.durationHours ?? 3) || 3;
  const pickupDate = clampNotPastDate(booking.pickupDate, todayDate) || todayDate;
  const pickupTime = booking.pickupTime || "10:00";

  if (!vehicle) {
    return null;
  }

  const hubMatch = (booking.hubs || []).find((h) => h.id === vehicle.hubId);
  const displayHub = hubMatch || booking.selectedHub || null;

  const hourlyRate = Number(vehicle.hourlyRate ?? vehicle.pricePerHour ?? 99);
  const baseRental = calculateBaseRental(vehicle, durationHours);
  const tierInfo = getTieredRateComparison(vehicle, durationHours);
  const deposit = Number(vehicle.securityDeposit ?? 1500);

  const availability =
    typeof booking.checkVehicleAvailability === "function"
      ? booking.checkVehicleAvailability(vehicle, pickupDate, pickupTime, durationHours)
      : {
          available: !vehicle.maintenance && vehicle.available !== false,
          reason: vehicle.maintenance ? "Under Maintenance" : "Available",
        };

  const handleBookNow = () => {
    booking.setSelectedVehicle?.(vehicle);
    if (vehicle.hubId) {
      booking.setSelectedHubId?.(vehicle.hubId);
    }
    navigate(`/vehicles/${vehicle.id}`, { state: { vehicle } });
  };

  const handleQuickCheckout = () => {
    if (!availability.available) return;
    booking.setSelectedVehicle?.(vehicle);
    if (vehicle.hubId) {
      booking.setSelectedHubId?.(vehicle.hubId);
    }
    navigate("/checkout", { state: { vehicle } });
  };

  return (
    <article
      style={{
        border: "1px solid #e2e8f0",
        borderRadius: "10px",
        overflow: "hidden",
        backgroundColor: "#ffffff",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        opacity: availability.available ? 1 : 0.85,
      }}
    >
      {vehicle.image && (
        <img
          src={vehicle.image}
          alt={vehicle.name}
          onError={(e) => handleVehicleImageError(e, vehicle.category, vehicle.name)}
          style={{ width: "100%", height: "175px", objectFit: "cover", borderRadius: "10px", display: "block" }}
        />
      )}

      <div
        style={{
          padding: "1rem",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: "0.75rem",
          flex: 1,
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.5rem",
              marginBottom: "0.4rem",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: "0.73rem",
                  fontWeight: "700",
                  padding: "0.2rem 0.5rem",
                  borderRadius: "999px",
                  backgroundColor: "#f1f5f9",
                  color: "#334155",
                }}
              >
                {vehicle.category || "Two-Wheeler"}
              </span>
              <span
                style={{
                  fontSize: "0.73rem",
                  fontWeight: "700",
                  padding: "0.2rem 0.5rem",
                  borderRadius: "999px",
                  backgroundColor: vehicle.fuelType === "Electric" ? "#dcfce7" : "#f8fafc",
                  color: vehicle.fuelType === "Electric" ? "#166534" : "#475569",
                  border: "1px solid #e2e8f0",
                }}
              >
                {vehicle.fuelType || "Petrol"}
              </span>
            </div>

            <span style={{ fontSize: "0.8rem", fontWeight: "700", color: "#16A34A" }}>
              from ₹{hourlyRate}/hr
            </span>
          </div>

          <h3
            style={{
              margin: "0.2rem 0",
              fontFamily: "var(--heading)",
              fontSize: "1.08rem",
              letterSpacing: "-0.02em",
              color: "#111827",
            }}
          >
            {vehicle.name || "Rental Bike"}
          </h3>

          <p style={{ margin: "0.25rem 0 0", fontSize: "0.78rem", color: "#475569", fontWeight: "600" }}>
            {vehicle.specLine || `${vehicle.engineOrRange || "110cc"} • ${vehicle.transmission || "Automatic"} • ${vehicle.category}`}
          </p>

          <p style={{ margin: "0.25rem 0 0", fontSize: "0.82rem", color: "#64748b" }}>
            Hub: {displayHub?.name || vehicle.hubName || "Sector 17 Plaza Hub"}
            {displayHub?.distanceKm != null ? ` (${displayHub.distanceKm} km)` : ""}
          </p>

          <p style={{ margin: "0.45rem 0 0", fontSize: "0.84rem", color: "#334155", fontVariantNumeric: "tabular-nums" }}>
            Slot ({durationHours}h): <strong>₹{Number(baseRental).toLocaleString("en-IN")}</strong>{" "}
            <span style={{ color: "#64748b", fontSize: "0.78rem" }}>
              (₹{tierInfo.effectivePerHour}/hr)
            </span>{" "}
            • Deposit: ₹{Number(deposit).toLocaleString("en-IN")}
          </p>

          <p style={{ margin: "0.4rem 0 0", fontSize: "0.75rem", color: "#15803d", fontWeight: "600" }}>
            ✓ {vehicle.inclusions || "1 Free Helmet • 200 km/day limit • Well-Serviced"}
          </p>

          <div style={{ marginTop: "0.45rem" }}>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.74rem",
                fontWeight: "700",
                padding: "0.2rem 0.55rem",
                borderRadius: "6px",
                backgroundColor: availability.available ? "#f0fdf4" : "#fef2f2",
                color: availability.available ? "#166534" : "#991b1b",
                border: `1px solid ${availability.available ? "#bbf7d0" : "#fecaca"}`,
              }}
            >
              {availability.available ? `Available (${pickupTime})` : availability.reason}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.25rem" }}>
          <button
            type="button"
            onClick={handleBookNow}
            style={{
              flex: 1,
              padding: "0.48rem 0.75rem",
              borderRadius: "6px",
              border: "none",
              backgroundColor: availability.available ? "#16A34A" : "#475569",
              color: "#ffffff",
              fontWeight: "600",
              fontSize: "0.84rem",
              cursor: "pointer",
            }}
          >
            {availability.available ? "Rent Now" : "View Details"}
          </button>

          <button
            type="button"
            disabled={!availability.available}
            onClick={handleQuickCheckout}
            style={{
              padding: "0.48rem 0.7rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              backgroundColor: availability.available ? "#f8fafc" : "#f1f5f9",
              color: availability.available ? "#334155" : "#94a3b8",
              fontSize: "0.83rem",
              fontWeight: "500",
              cursor: availability.available ? "pointer" : "not-allowed",
            }}
          >
            Checkout
          </button>
        </div>
      </div>
    </article>
  );
}
