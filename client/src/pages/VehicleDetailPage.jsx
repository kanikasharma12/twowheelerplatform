/**
 * Bike / Scooter Detail page matching the white + green (#16A34A) UI:
 * - Full-width rounded hero image with Back to Bikes & wishlist button
 * - Left: Title, rating, daily/hourly price, 4 two-wheeler specs (Engine/Range, Brakes, Alloy Wheels, Helmet Included),
 *   Description/Specifications/Reviews tabs, and package picker
 * - Right: Check Availability card with date/time/duration + Proceed to Checkout + scenic bike photo
 */
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { HUB_LOCATIONS, useBooking } from "../context/BookingContext";
import { MOCK_VEHICLES, PRICING_SLABS } from "../data/mockVehicles";
import {
  calculateBaseRental,
  calculateBookingSummary,
  getTieredRateComparison,
} from "../utils/pricing";
import { clampNotPastDate, getTodayLocalDateStr } from "../utils/dateUtils";
import { handleVehicleImageError } from "../utils/imageFallback";

const SCENIC_BIKE_CARD =
  "https://images.unsplash.com/photo-1558980394-4c7c9299fe96?auto=format&fit=crop&w=800&q=80";

export default function VehicleDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const booking = useBooking() || {};

  const [activeTab, setActiveTab] = useState("description");
  const [liked, setLiked] = useState(false);

  const hubs =
    Array.isArray(booking.hubs) && booking.hubs.length > 0
      ? booking.hubs
      : HUB_LOCATIONS;

  const todayDate = getTodayLocalDateStr();
  const durationHours = Number(booking.durationHours ?? 3) || 3;
  const helmetCount = Number(booking.helmetCount ?? 1) || 1;
  const couponCode = booking.couponCode || "";
  const pickupDate = clampNotPastDate(booking.pickupDate, todayDate) || todayDate;
  const pickupTime = booking.pickupTime || "10:00";

  const vehicle = useMemo(() => {
    const list =
      Array.isArray(booking.vehicles) && booking.vehicles.length > 0
        ? booking.vehicles
        : MOCK_VEHICLES;

    const matchedById = list.find((item) => String(item.id) === String(id));
    if (matchedById) return matchedById;
    if (location.state?.vehicle) return location.state.vehicle;

    return (
      booking.selectedVehicle ||
      list[0] || {
        id: id || "veh-101",
        name: "Honda Activa 6G",
        category: "Scooter",
        hourlyRate: 49,
        dailyRate: 499,
        securityDeposit: 1000,
      }
    );
  }, [id, location.state, booking.vehicles, booking.selectedVehicle]);

  const selectedHub =
    hubs.find((h) => h.id === vehicle?.hubId) ||
    booking.selectedHub ||
    booking.activeHub ||
    booking.hub ||
    hubs[0];

  const hourlyRate = Number(vehicle?.hourlyRate ?? 49);
  const dailyRate = Number(vehicle?.dailyRate ?? 499);
  const tierComparison = getTieredRateComparison(vehicle, durationHours);
  const summary =
    typeof booking.getPricingForVehicle === "function"
      ? booking.getPricingForVehicle(vehicle, durationHours, helmetCount)
      : calculateBookingSummary({
          vehicle,
          durationHours,
          helmetCount,
          couponCode,
        });

  const availability =
    typeof booking.checkVehicleAvailability === "function"
      ? booking.checkVehicleAvailability(vehicle, pickupDate, pickupTime, durationHours)
      : {
          available: !vehicle?.maintenance && vehicle?.available !== false,
          reason: vehicle?.maintenance ? "Under Maintenance" : "Available",
        };

  const handleProceedToCheckout = () => {
    if (!availability.available) return;
    booking.setSelectedVehicle?.(vehicle);
    if (selectedHub?.id) {
      booking.setSelectedHubId?.(selectedHub.id);
    }
    navigate("/checkout", { state: { vehicle } });
  };

  return (
    <section
      style={{
        maxWidth: "1100px",
        margin: "1.75rem auto 3rem",
        padding: "0 1.5rem",
        textAlign: "left",
      }}
    >
      {/* Hero Vehicle Photo Banner */}
      <div
        style={{
          position: "relative",
          borderRadius: "18px",
          overflow: "hidden",
          border: "1px solid #e2e8f0",
          backgroundColor: "#f8fafc",
          marginBottom: "1.5rem",
        }}
      >
        <img
          src={vehicle.image}
          alt={vehicle.name}
          onError={(e) => handleVehicleImageError(e, vehicle.category, vehicle.name)}
          style={{
            width: "100%",
            height: "320px",
            objectFit: "cover",
            display: "block",
          }}
        />

        <Link
          to="/vehicles"
          style={{
            position: "absolute",
            top: "14px",
            left: "14px",
            textDecoration: "none",
            padding: "0.45rem 0.9rem",
            borderRadius: "999px",
            backgroundColor: "rgba(255, 255, 255, 0.94)",
            border: "1px solid #e2e8f0",
            color: "#0f172a",
            fontSize: "0.82rem",
            fontWeight: "700",
          }}
        >
          ← Back to Bikes
        </Link>

        <button
          type="button"
          aria-label="Toggle wishlist"
          onClick={() => setLiked((p) => !p)}
          style={{
            position: "absolute",
            top: "14px",
            right: "14px",
            width: "36px",
            height: "36px",
            borderRadius: "50%",
            border: "1px solid #e2e8f0",
            backgroundColor: "rgba(255, 255, 255, 0.94)",
            color: liked ? "#dc2626" : "#475569",
            fontSize: "1rem",
            cursor: "pointer",
          }}
        >
          {liked ? "♥" : "♡"}
        </button>
      </div>

      {/* 2-Column Details + Check Availability */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
          gap: "1.5rem",
          alignItems: "start",
        }}
      >
        {/* Left Details Column */}
        <div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.45rem" }}>
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: "700",
                padding: "0.22rem 0.65rem",
                borderRadius: "999px",
                backgroundColor: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#15803d",
              }}
            >
              {vehicle.category || "Two-Wheeler"}
            </span>
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: "700",
                padding: "0.22rem 0.65rem",
                borderRadius: "999px",
                backgroundColor: availability.available ? "#dcfce7" : "#fee2e2",
                color: availability.available ? "#166534" : "#991b1b",
              }}
            >
              {availability.available ? "Available" : availability.reason}
            </span>
          </div>

          <h1
            style={{
              margin: "0 0 0.35rem",
              fontFamily: "var(--heading)",
              fontSize: "1.85rem",
              fontWeight: "800",
              letterSpacing: "-0.02em",
              color: "#111827",
            }}
          >
            {vehicle.name}
          </h1>

          <div
            style={{
              fontSize: "0.88rem",
              color: "#475569",
              marginBottom: "0.75rem",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <span style={{ color: "#f59e0b" }}>★</span>{" "}
            <strong style={{ color: "#111827" }}>{vehicle.rating || 4.8}</strong>{" "}
            ({Number(vehicle.reviewsCount || 850).toLocaleString("en-IN")} reviews) • Hub:{" "}
            <strong>{selectedHub?.name || "Sector 17 Plaza Hub"}</strong>
            {selectedHub?.lat && (
              <>
                {" "}•{" "}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedHub.lat},${selectedHub.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "#16A34A", fontWeight: "700", textDecoration: "none" }}
                >
                  Directions
                </a>
              </>
            )}
          </div>

          <div style={{ marginBottom: "0.85rem", fontVariantNumeric: "tabular-nums" }}>
            <strong style={{ fontSize: "1.7rem", fontWeight: "800", color: "#111827" }}>
              ₹{dailyRate.toLocaleString("en-IN")}
            </strong>
            <span style={{ fontSize: "0.95rem", color: "#64748b" }}> / day</span>
            <span style={{ fontSize: "0.84rem", color: "#16A34A", fontWeight: "700", marginLeft: "0.75rem" }}>
              (or ₹{hourlyRate}/hr • {durationHours}h slot: ₹{Number(summary?.baseRental ?? 0).toLocaleString("en-IN")})
            </span>
          </div>

          <p style={{ margin: "0 0 0.85rem", fontSize: "0.92rem", color: "#475569", lineHeight: 1.55 }}>
            {vehicle.description ||
              "Well-maintained and hub-inspected two-wheeler ready for smooth city rides and highway trips."}
          </p>

          {/* Compact Feature Specs */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: "0.55rem",
              padding: "0.8rem",
              borderRadius: "12px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              marginBottom: "0.75rem",
              fontSize: "0.78rem",
              textAlign: "center",
              fontWeight: "700",
              color: "#111827",
            }}
          >
            <div>{vehicle.engineOrRange || "110cc"}</div>
            <div>{vehicle.transmission || "Automatic"}</div>
            <div>{vehicle.mileageOrRange || vehicle.brakes || "ABS"}</div>
            <div>{vehicle.category || "Scooter"}</div>
          </div>

          {/* Rental Inclusions */}
          <div
            style={{
              padding: "0.6rem 0.85rem",
              borderRadius: "10px",
              backgroundColor: "#f0fdf4",
              border: "1px solid #bbf7d0",
              color: "#15803d",
              fontSize: "0.8rem",
              fontWeight: "600",
              marginBottom: "1.2rem",
            }}
          >
            ✓ {vehicle.inclusions || "1 Free Helmet • 200 km/day limit • Well-Serviced"}
          </div>

          {/* Description | Specifications | Reviews Tabs */}
          <div style={{ borderBottom: "1px solid #e2e8f0", display: "flex", gap: "1.25rem", marginBottom: "0.9rem" }}>
            {[
              { id: "description", label: "Description" },
              { id: "specs", label: "Specifications" },
              { id: "reviews", label: "Reviews" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  background: "none",
                  border: "none",
                  borderBottom: activeTab === tab.id ? "2px solid #16A34A" : "2px solid transparent",
                  padding: "0.55rem 0",
                  fontSize: "0.88rem",
                  fontWeight: activeTab === tab.id ? "700" : "500",
                  color: activeTab === tab.id ? "#16A34A" : "#64748b",
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "description" && (
            <div style={{ fontSize: "0.88rem", color: "#475569", lineHeight: 1.6 }}>
              <p style={{ margin: "0 0 0.65rem" }}>
                Ride further with the <strong>{vehicle.name}</strong> ({vehicle.category}). Inspected before every handover and delivered with a complimentary sanitized helmet.
              </p>
              <p style={{ margin: 0 }}>{vehicle.fuelPolicy}</p>
            </div>
          )}

          {activeTab === "specs" && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.65rem",
                fontSize: "0.84rem",
                color: "#334155",
              }}
            >
              <div><strong>Fuel / Power:</strong> {vehicle.fuelType || "Petrol"}</div>
              <div><strong>Transmission:</strong> {vehicle.transmission || "Automatic"}</div>
              <div><strong>Engine / Range:</strong> {vehicle.engineOrRange || "110cc"}</div>
              <div><strong>Braking / Highlight:</strong> {vehicle.mileageOrRange || vehicle.brakes || "ABS"}</div>
              <div><strong>Km Allowance:</strong> {vehicle.kmLimitPerDay || 200} km/day (₹{vehicle.extraKmCharge || 4}/km extra)</div>
              <div><strong>Deposit &amp; Grace:</strong> ₹{Number(summary?.securityDeposit ?? 1000).toLocaleString("en-IN")} • {vehicle.gracePeriodMinutes || 15} min grace</div>
            </div>
          )}

          {activeTab === "reviews" && (
            <div style={{ fontSize: "0.86rem", color: "#334155", display: "flex", flexDirection: "column", gap: "0.55rem" }}>
              <div><strong>Aarav S. ★ 5.0</strong> — Clean scooter, smooth pickup, and great mileage!</div>
              <div><strong>Priya N. ★ 4.8</strong> — Very comfortable bike with sanitized helmet included.</div>
            </div>
          )}

          {/* Hourly & Daily Package Selector */}
          <div style={{ marginTop: "1.25rem" }}>
            <div style={{ fontSize: "0.82rem", fontWeight: "700", color: "#0f172a", marginBottom: "0.5rem" }}>
              Select Rental Duration ({durationHours}h • Effective ₹{tierComparison.effectivePerHour}/hr)
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.45rem" }}>
              {PRICING_SLABS.map((slab) => {
                const slabTotal = calculateBaseRental(vehicle, slab.hours);
                const isActive = durationHours === slab.hours;
                return (
                  <button
                    key={slab.hours}
                    type="button"
                    onClick={() => booking.setDurationHours?.(slab.hours)}
                    style={{
                      padding: "0.45rem 0.35rem",
                      borderRadius: "8px",
                      border: isActive ? "1px solid #16A34A" : "1px solid #e2e8f0",
                      backgroundColor: isActive ? "#f0fdf4" : "#ffffff",
                      cursor: "pointer",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "0.74rem", fontWeight: "700", color: "#0f172a" }}>
                      {slab.hours}h
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "#16A34A", fontWeight: "700" }}>
                      ₹{slabTotal}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Check Availability Card */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "1.3rem",
              backgroundColor: "#ffffff",
              boxShadow: "0 10px 24px rgba(15, 23, 42, 0.05)",
            }}
          >
            <h2 style={{ margin: "0 0 0.9rem", fontSize: "1.12rem", color: "#0f172a" }}>
              Check Availability
            </h2>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem", marginBottom: "1rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                Pick Date
                <input
                  type="date"
                  min={todayDate}
                  value={pickupDate}
                  onChange={(e) =>
                    booking.setPickupDate?.(
                      e.target.value ? clampNotPastDate(e.target.value, todayDate) : todayDate
                    )
                  }
                  style={{ padding: "0.5rem 0.65rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.86rem" }}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                  Pick Time
                  <input
                    type="time"
                    value={pickupTime}
                    onChange={(e) => booking.setPickupTime?.(e.target.value)}
                    style={{ padding: "0.5rem 0.65rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.86rem" }}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                  Duration
                  <select
                    value={durationHours}
                    onChange={(e) => booking.setDurationHours?.(Number(e.target.value))}
                    style={{ padding: "0.5rem 0.65rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.86rem" }}
                  >
                    {PRICING_SLABS.map((s) => (
                      <option key={s.hours} value={s.hours}>
                        {s.hours} {s.hours === 1 ? "Hour" : "Hours"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div
              style={{
                padding: "0.8rem",
                borderRadius: "10px",
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontSize: "0.84rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.4rem",
                marginBottom: "1rem",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Rental ({durationHours}h)</span>
                <span>₹{summary?.baseRental ?? 0}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Convenience + GST (18%)</span>
                <span>₹{(summary?.convenienceFee ?? 29) + (summary?.gstAmount ?? 0)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Refundable Deposit</span>
                <span>₹{summary?.securityDeposit ?? 1000}</span>
              </div>
              <div
                style={{
                  borderTop: "1px solid #e2e8f0",
                  paddingTop: "0.45rem",
                  display: "flex",
                  justifyContent: "space-between",
                  fontWeight: "800",
                  color: "#16A34A",
                  fontSize: "0.98rem",
                }}
              >
                <span>Total Payable</span>
                <span>₹{summary?.totalPayable ?? 0}</span>
              </div>
            </div>

            {!availability.available && (
              <div
                style={{
                  marginBottom: "0.85rem",
                  padding: "0.6rem 0.8rem",
                  borderRadius: "8px",
                  backgroundColor: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  fontSize: "0.82rem",
                  fontWeight: "600",
                }}
              >
                {availability.reason}
              </div>
            )}

            <button
              type="button"
              disabled={!availability.available}
              onClick={handleProceedToCheckout}
              style={{
                width: "100%",
                padding: "0.78rem 1rem",
                borderRadius: "10px",
                border: "none",
                backgroundColor: availability.available ? "#16A34A" : "#cbd5e1",
                color: availability.available ? "#ffffff" : "#475569",
                fontWeight: "700",
                fontSize: "0.92rem",
                cursor: availability.available ? "pointer" : "not-allowed",
              }}
            >
              {availability.available ? "Proceed to Checkout" : "Slot Unavailable"}
            </button>

            <div
              style={{
                marginTop: "0.75rem",
                textAlign: "center",
                fontSize: "0.78rem",
                fontWeight: "600",
                color: "#15803d",
              }}
            >
              ✓ Free Cancellation Up to 24hrs
            </div>
          </div>

          <div
            style={{
              borderRadius: "14px",
              overflow: "hidden",
              border: "1px solid #e2e8f0",
              height: "130px",
            }}
          >
            <img
              src={SCENIC_BIKE_CARD}
              alt="Motorcycle cruising on highway"
              onError={(e) => handleVehicleImageError(e, "Commuter Bike", "MotoRide")}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
