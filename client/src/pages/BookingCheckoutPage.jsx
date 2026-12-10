/**
 * Booking Checkout page matching the clean 2-column reference layout:
 * - Left: Bike Summary card (photo, name, price, slot/duration, total breakdown, hold timer, coupon)
 * - Right: Your Details (Full Name, Email, Phone), KYC banner, Payment Method radios (UPI, Card, Wallet, Net Banking), Confirm Booking CTA
 */
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { HUB_LOCATIONS, useBooking } from "../context/BookingContext";
import { MOCK_VEHICLES } from "../data/mockVehicles";
import { calculateBookingSummary } from "../utils/pricing";
import { clampNotPastDate, getTodayLocalDateStr } from "../utils/dateUtils";
import { handleVehicleImageError } from "../utils/imageFallback";
import KycStatusBanner from "../components/booking/KycStatusBanner";
import SlotDurationPicker from "../components/booking/SlotDurationPicker";
import CouponBox from "../components/booking/CouponBox";
import PriceBreakdownCard from "../components/booking/PriceBreakdownCard";
import SlotHoldTimer from "../components/booking/SlotHoldTimer";

export default function BookingCheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth() || {};
  const booking = useBooking() || {};

  const user = auth.user || {
    name: "Aarav Sharma",
    email: "aarav.sharma@example.com",
    phone: "+91 98765 43210",
    kycStatus: "pending",
    isAuthenticated: false,
  };
  const isKycVerified = user.kycStatus === "verified";
  const hubs = Array.isArray(booking.hubs) && booking.hubs.length > 0 ? booking.hubs : HUB_LOCATIONS;

  const todayDate = getTodayLocalDateStr();
  const durationHours = Number(booking.durationHours ?? 3) || 3;
  const helmetCount = Number(booking.helmetCount ?? 1) || 1;
  const couponCode = booking.couponCode || "";
  const pickupDate = clampNotPastDate(booking.pickupDate, todayDate) || todayDate;
  const pickupTime = booking.pickupTime || "10:00";

  const fleetList =
    Array.isArray(booking.vehicles) && booking.vehicles.length > 0
      ? booking.vehicles
      : MOCK_VEHICLES;

  const rawVehicle =
    location.state?.vehicle ||
    booking.selectedVehicle ||
    fleetList[0] || {
      id: "veh-101",
      name: "Honda Activa 6G",
      category: "Scooter",
      hourlyRate: 49,
      dailyRate: 299,
      securityDeposit: 1000,
    };

  const vehicle = fleetList.find((v) => v.id === rawVehicle.id) || rawVehicle;
  const selectedHub =
    hubs.find((h) => h.id === vehicle.hubId) ||
    booking.selectedHub ||
    booking.activeHub ||
    booking.hub ||
    hubs[0];

  const [riderName, setRiderName] = useState(user.name || "");
  const [riderEmail, setRiderEmail] = useState(user.email || "");
  const [riderPhone, setRiderPhone] = useState(user.phone || "");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [errorMsg, setErrorMsg] = useState("");

  const availability =
    typeof booking.checkVehicleAvailability === "function"
      ? booking.checkVehicleAvailability(vehicle, pickupDate, pickupTime, durationHours)
      : {
          available: !vehicle.maintenance && vehicle.available !== false,
          reason: vehicle.maintenance ? "Under Maintenance" : "Available",
        };

  const summary =
    typeof booking.getPricingForVehicle === "function"
      ? booking.getPricingForVehicle(vehicle, durationHours, helmetCount)
      : calculateBookingSummary({
          vehicle,
          durationHours,
          helmetCount,
          couponCode,
        });

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!availability.available) {
      setErrorMsg(`Booking blocked: ${availability.reason}`);
      return;
    }

    if (booking.holdSecondsLeft === 0) {
      setErrorMsg("Slot hold expired. Please click 'Hold Slot Again' before paying.");
      return;
    }

    if (!isKycVerified) {
      setErrorMsg("Your KYC is not verified yet. Please complete one-time KYC in Account & KYC before confirming booking.");
      return;
    }

    if (riderName.trim() && (riderName !== user.name || riderEmail !== user.email)) {
      auth.updateProfile?.({
        name: riderName.trim(),
        email: riderEmail.trim(),
      });
    }

    const created =
      typeof booking.createBooking === "function"
        ? booking.createBooking(vehicle, {
            hubId: selectedHub?.id,
            pickupDate,
            pickupTime,
            durationHours,
            helmetCount,
          })
        : { id: `BKG-${Math.floor(1000 + Math.random() * 9000)}` };

    if (created?.error) {
      setErrorMsg(`Booking blocked: ${created.error}`);
      return;
    }

    navigate("/my-rides", { state: { newBookingId: created?.id } });
  };

  return (
    <section
      style={{
        maxWidth: "1050px",
        margin: "2rem auto 3rem",
        padding: "0 1.5rem",
        textAlign: "left",
      }}
    >
      <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.8rem", fontWeight: "800", color: "#0f172a" }}>
        Booking
      </h1>
      <p style={{ margin: "0 0 1.2rem", color: "#64748b", fontSize: "0.9rem" }}>
        Review your bike summary, enter rider details, and select a payment method.
      </p>

      <KycStatusBanner />

      {!isKycVerified && (
        <div
          style={{
            marginTop: "0.85rem",
            padding: "0.85rem 1rem",
            borderRadius: "10px",
            backgroundColor: "#fffbeb",
            border: "1px solid #fde68a",
            color: "#92400e",
            fontSize: "0.86rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.6rem",
          }}
        >
          <span>
            One-time KYC required before ride confirmation (current status:{" "}
            <strong>{(user.kycStatus || "pending").toUpperCase()}</strong>).
          </span>
          <Link
            to="/account"
            style={{
              textDecoration: "none",
              padding: "0.4rem 0.8rem",
              borderRadius: "8px",
              backgroundColor: "#16A34A",
              color: "#ffffff",
              fontWeight: "700",
              fontSize: "0.82rem",
            }}
          >
            Complete KYC in Account
          </Link>
        </div>
      )}

      <form
        onSubmit={handleConfirmBooking}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "1.35rem",
          marginTop: "1.25rem",
          alignItems: "start",
        }}
      >
        {/* Left Column: Bike Summary & Slot */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div
            style={{
              padding: "1.2rem",
              borderRadius: "14px",
              border: "1px solid #e2e8f0",
              backgroundColor: "#ffffff",
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
              boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#0f172a" }}>Bike Summary</h2>
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  padding: "0.2rem 0.55rem",
                  borderRadius: "999px",
                  backgroundColor: availability.available ? "#dcfce7" : "#fee2e2",
                  color: availability.available ? "#166534" : "#991b1b",
                }}
              >
                {availability.available ? "Slot Available" : availability.reason}
              </span>
            </div>

            {vehicle.image && (
              <img
                src={vehicle.image}
                alt={vehicle.name}
                onError={(e) => handleVehicleImageError(e, vehicle.category, vehicle.name)}
                style={{ width: "100%", height: "160px", objectFit: "cover", borderRadius: "10px" }}
              />
            )}

            <div>
              <div style={{ fontSize: "1.05rem", fontWeight: "800", color: "#0f172a" }}>
                {vehicle.name}
              </div>
              <div style={{ fontSize: "0.84rem", color: "#16A34A", fontWeight: "700" }}>
                ₹{vehicle.dailyRate ?? 299} / day • ₹{vehicle.hourlyRate ?? 49} / hr
              </div>
              <div style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "0.2rem" }}>
                {vehicle.category} • {selectedHub?.name || "Sector 17 Plaza Hub"}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", color: "#334155" }}>
                Pickup Date
                <input
                  type="date"
                  min={todayDate}
                  value={pickupDate}
                  onChange={(e) =>
                    booking.setPickupDate?.(
                      e.target.value ? clampNotPastDate(e.target.value, todayDate) : todayDate
                    )
                  }
                  style={{ padding: "0.45rem 0.6rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.84rem" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", color: "#334155" }}>
                Pickup Time
                <input
                  type="time"
                  value={pickupTime}
                  onChange={(e) => booking.setPickupTime?.(e.target.value)}
                  style={{ padding: "0.45rem 0.6rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.84rem" }}
                />
              </label>
            </div>

            <SlotHoldTimer vehicle={vehicle} />
          </div>

          <SlotDurationPicker
            vehicle={vehicle}
            durationHours={durationHours}
            onChangeHours={(hrs) => booking.setDurationHours?.(hrs)}
            helmetCount={helmetCount}
            setHelmetCount={(cnt) => booking.setHelmetCount?.(cnt)}
          />

          <CouponBox
            couponCode={couponCode}
            setCouponCode={(code) => booking.setCouponCode?.(code)}
          />
        </div>

        {/* Right Column: Your Details, Payment Method, Breakdown & Confirm */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div
            style={{
              padding: "1.2rem",
              borderRadius: "14px",
              border: "1px solid #e2e8f0",
              backgroundColor: "#ffffff",
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
              boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#0f172a" }}>Your Details</h2>

            <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
              Full Name
              <input
                type="text"
                value={riderName}
                onChange={(e) => setRiderName(e.target.value)}
                placeholder="John Doe"
                style={{ padding: "0.52rem 0.7rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.86rem" }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
              Email Address
              <input
                type="email"
                value={riderEmail}
                onChange={(e) => setRiderEmail(e.target.value)}
                placeholder="rider@example.com"
                style={{ padding: "0.52rem 0.7rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.86rem" }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
              Phone Number
              <input
                type="text"
                value={riderPhone}
                onChange={(e) => setRiderPhone(e.target.value)}
                placeholder="+91 98765 43210"
                style={{ padding: "0.52rem 0.7rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.86rem" }}
              />
            </label>

            <div style={{ marginTop: "0.35rem" }}>
              <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", color: "#0f172a" }}>
                Payment Method
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", fontSize: "0.86rem" }}>
                {["UPI", "Card", "Wallet", "Net Banking"].map((method) => (
                  <label
                    key={method}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      padding: "0.45rem 0.65rem",
                      borderRadius: "8px",
                      border: paymentMethod === method ? "1px solid #16A34A" : "1px solid #e2e8f0",
                      backgroundColor: paymentMethod === method ? "#f0fdf4" : "#ffffff",
                      cursor: "pointer",
                      fontWeight: paymentMethod === method ? "600" : "400",
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === method}
                      onChange={() => setPaymentMethod(method)}
                      style={{ accentColor: "#16A34A" }}
                    />
                    {method}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <PriceBreakdownCard
            summary={summary}
            durationHours={durationHours}
            helmetCount={helmetCount}
          />

          {!availability.available && (
            <div
              style={{
                padding: "0.75rem 0.9rem",
                borderRadius: "8px",
                backgroundColor: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#991b1b",
                fontSize: "0.84rem",
                fontWeight: "600",
              }}
            >
              Cannot confirm booking: {availability.reason}. Please choose a different slot or vehicle.
            </div>
          )}

          {errorMsg && (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "#b91c1c", fontWeight: "600" }}>
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={!availability.available}
            style={{
              padding: "0.82rem 1.1rem",
              borderRadius: "10px",
              border: "none",
              backgroundColor: availability.available ? "#16A34A" : "#cbd5e1",
              color: availability.available ? "#ffffff" : "#475569",
              fontWeight: "700",
              fontSize: "0.95rem",
              cursor: availability.available ? "pointer" : "not-allowed",
            }}
          >
            {availability.available
              ? `Confirm Booking (₹${summary?.totalPayable ?? 0})`
              : "Slot Unavailable"}
          </button>

          <div style={{ textAlign: "center", fontSize: "0.78rem", color: "#15803d", fontWeight: "600" }}>
            ✓ Your data is safe &amp; secure
          </div>
        </div>
      </form>
    </section>
  );
}
