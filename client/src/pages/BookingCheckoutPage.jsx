/**
 * Booking Checkout page with backend booking creation, Razorpay order,
 * checkout popup, and payment signature verification.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { HUB_LOCATIONS, useBooking } from "../context/BookingContext";
import { API_ROOT } from "../utils/apiBase";
import { calculateBookingSummary } from "../utils/pricing";
import { clampNotPastDate, clampNotPastTimeForDate, getNowLocalTimeStr, getTodayLocalDateStr } from "../utils/dateUtils";
import { handleVehicleImageError } from "../utils/imageFallback";
import { isMongoObjectId } from "../utils/vehicleIds";
import KycStatusBanner from "../components/booking/KycStatusBanner";
import SlotDurationPicker from "../components/booking/SlotDurationPicker";
import CouponBox from "../components/booking/CouponBox";
import PriceBreakdownCard from "../components/booking/PriceBreakdownCard";
import SlotHoldTimer from "../components/booking/SlotHoldTimer";

const isTokenValid = (rawToken) => {
  if (!rawToken || typeof rawToken !== "string") return false;
  const parts = rawToken.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

const readApiResponse = async (response, fallbackMessage) => {
  let data;
  try {
    data = await response.json();
  } catch {
    if (!response.ok) {
      const err = new Error(`${fallbackMessage} (HTTP ${response.status})`);
      err.status = response.status;
      throw err;
    }
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    const err = new Error(data?.message || data?.error || `${fallbackMessage} (HTTP ${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
};

const CHECKOUT_DRAFT_KEY = "motoride_checkout_draft_v1";

const readCheckoutDraft = () => {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeCheckoutDraft = (draft) => {
  try {
    sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors
  }
};

export default function BookingCheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth() || {};
  const booking = useBooking() || {};

  const savedDraft = readCheckoutDraft();
  const user = auth.user || {
    name: "",
    email: "",
    phone: "",
    kycStatus: "pending",
    isAuthenticated: false,
  };
  const hubs = Array.isArray(booking.hubs) && booking.hubs.length > 0 ? booking.hubs : HUB_LOCATIONS;

  const todayDate = getTodayLocalDateStr();
  const durationHours = Number(booking.durationHours ?? savedDraft?.durationHours ?? 3) || 3;
  const helmetCount = Number(booking.helmetCount ?? savedDraft?.helmetCount ?? 1) || 1;
  const couponCode = booking.couponCode || savedDraft?.couponCode || "";
  const pickupDate = clampNotPastDate(booking.pickupDate || savedDraft?.pickupDate, todayDate) || todayDate;
  const pickupTime = booking.pickupTime || savedDraft?.pickupTime || "10:00";

  const fleetList = (Array.isArray(booking.vehicles) ? booking.vehicles : []).filter(
    (item) => isMongoObjectId(item?._id)
  );
  const selectedVehicleCandidate = location.state?.vehicle || booking.selectedVehicle;
  const selectedVehicleKey =
    selectedVehicleCandidate?._id || selectedVehicleCandidate?.id || savedDraft?.vehicleId;
  const vehicle =
    fleetList.find((item) => String(item._id) === String(selectedVehicleKey)) ||
    fleetList[0] || {
      _id: "",
      id: "",
      name: "No backend vehicle available",
      category: "Two-Wheeler",
      hourlyRate: 0,
      dailyRate: 0,
      securityDeposit: 0,
      available: false,
    };
  const selectedHub =
    hubs.find((h) => h.id === (vehicle.hubId || savedDraft?.hubId)) ||
    booking.selectedHub ||
    booking.activeHub ||
    booking.hub ||
    hubs[0];

  const [riderName, setRiderName] = useState(user.name || "");
  const [riderEmail, setRiderEmail] = useState(user.email || "");
  const [riderPhone, setRiderPhone] = useState(user.phone || "");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [errorMsg, setErrorMsg] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const startSlotHoldRef = booking.startSlotHold;
  useEffect(() => {
    startSlotHoldRef?.();
  }, [startSlotHoldRef]);

  useEffect(() => {
    if (isMongoObjectId(vehicle?._id)) {
      writeCheckoutDraft({
        vehicleId: vehicle._id,
        hubId: selectedHub?.id || vehicle.hubId || "",
        pickupDate,
        pickupTime,
        durationHours,
        helmetCount,
        couponCode,
      });
    }
  }, [vehicle?._id, vehicle?.hubId, selectedHub?.id, pickupDate, pickupTime, durationHours, helmetCount, couponCode]);

  useEffect(() => {
    if (isTokenValid(auth?.token) && auth?.isCustomerLoggedIn) {
      setNeedsLogin(false);
      setErrorMsg((prev) =>
        /please login with your email|session expired/i.test(prev) ? "" : prev
      );
      if (user?.name && !riderName) setRiderName(user.name);
      if (user?.email && !riderEmail) setRiderEmail(user.email);
      if (user?.phone && !riderPhone) setRiderPhone(user.phone);
    }
  }, [auth?.token, auth?.isCustomerLoggedIn, user?.name, user?.email, user?.phone, riderName, riderEmail, riderPhone]);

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

  const getAuthToken = () => {
    if (auth?.token) return auth.token;
    const directToken = localStorage.getItem("token");
    if (directToken) return directToken;

    const storedAuthValue = localStorage.getItem("motoride_auth_v1");
    if (!storedAuthValue) return "";
    try {
      const storedAuth = JSON.parse(storedAuthValue);
      return (
        storedAuth?.token ||
        storedAuth?.auth?.token ||
        storedAuth?.session?.token ||
        storedAuth?.customerSession?.token ||
        ""
      );
    } catch {
      return "";
    }
  };

  const handleAuthRequired = () => {
    if (isMongoObjectId(vehicle?._id)) {
      writeCheckoutDraft({
        vehicleId: vehicle._id,
        hubId: selectedHub?.id || vehicle.hubId || "",
        pickupDate,
        pickupTime,
        durationHours,
        helmetCount,
        couponCode,
      });
    }
    auth.logoutUser?.();
    setNeedsLogin(true);
    setErrorMsg("Your session expired or is missing. Please sign in with your email and password to confirm your booking.");
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg("");
    setNeedsLogin(false);

    if (booking.vehicleCatalogStatus === "loading") {
      setErrorMsg("Loading vehicles from the backend. Please try again in a moment.");
      return;
    }

    if (!isMongoObjectId(vehicle._id)) {
      setErrorMsg(
        booking.vehicleCatalogError ||
          "No valid MongoDB vehicle is available. Booking is disabled until the backend catalog loads."
      );
      return;
    }

    if (!availability.available) {
      setErrorMsg(`Booking blocked: ${availability.reason}`);
      return;
    }

    if (booking.holdSecondsLeft === 0) {
      setErrorMsg("Slot hold expired. Please click 'Hold Slot Again' before paying.");
      return;
    }

    if (user?.kycStatus === "blocked" || user?.isBlocked) {
      setErrorMsg("Your account is currently blocked. Please contact MotoRide support before booking.");
      return;
    }

    const token = getAuthToken();
    if (!isTokenValid(token)) {
      handleAuthRequired();
      return;
    }

    if (!window.Razorpay) {
      setErrorMsg("Razorpay checkout failed to load. Check internet connection and index.html script.");
      return;
    }

    const vehicleId = vehicle._id;
    const headers = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const startDateTime = new Date(`${pickupDate}T${pickupTime || "10:00"}:00`);
    const endDateTime = new Date(startDateTime.getTime() + durationHours * 60 * 60 * 1000);

    const securityDepositAmount = Number(
      summary?.securityDeposit ?? vehicle.securityDeposit ?? 0
    );
    const rentalAmount = Number(summary?.totalPayable) - securityDepositAmount;
    if (
      !Number.isFinite(rentalAmount) ||
      rentalAmount < 0 ||
      !Number.isFinite(securityDepositAmount) ||
      securityDepositAmount < 0
    ) {
      setErrorMsg("The selected vehicle has invalid pricing. Please reload the catalog and try again.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (riderName.trim() && (riderName !== user.name || riderEmail !== user.email)) {
        auth.updateProfile?.({
          name: riderName.trim(),
          email: riderEmail.trim(),
        });
      }

      const bookingRes = await fetch(`${API_ROOT}/bookings`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          vehicleId,
          hub: selectedHub?.name || selectedHub?.id || "Sector 17 Hub",
          pickupAt: startDateTime.toISOString(),
          dropAt: endDateTime.toISOString(),
          helmetCount: Math.max(0, Number(helmetCount) || 0),
          couponCode: String(couponCode || "").trim().toUpperCase(),
        }),
      });

      const bookingData = await readApiResponse(bookingRes, "Could not create booking on server");
      if (!bookingData.paymentId || !bookingData.booking?._id) {
        throw new Error("The booking response did not include a booking ID and paymentId.");
      }

      const orderRes = await fetch(`${API_ROOT}/payments/create-order`, {
        method: "POST",
        headers,
        body: JSON.stringify({ paymentId: bookingData.paymentId }),
      });

      const orderData = await readApiResponse(orderRes, "Could not create Razorpay order");
      if (!orderData.order) {
        throw new Error("The payment response did not include a Razorpay order.");
      }
      if (!orderData.order.id || !Number.isFinite(Number(orderData.order.amount))) {
        throw new Error("The Razorpay order is missing its ID or amount.");
      }
      if (!(orderData.keyId || import.meta.env.VITE_RAZORPAY_KEY)) {
        throw new Error("Razorpay key is not configured on the server or client.");
      }

      const options = {
        key: orderData.keyId || import.meta.env.VITE_RAZORPAY_KEY,
        amount: orderData.order.amount,
        currency: orderData.order.currency || "INR",
        name: "MotoRide",
        description: `${vehicle.name} (${durationHours}h) + Security Deposit`,
        order_id: orderData.order.id,
        prefill: {
          name: riderName || user.name || "",
          email: riderEmail || user.email || "",
          contact: String(riderPhone || user.phone || "").replace(/[^\d+]/g, ""),
        },
        handler: async (rzpResponse) => {
          try {
            const verifyRes = await fetch(`${API_ROOT}/payments/verify`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                paymentId: orderData.paymentId,
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              }),
            });

            const verifyData = await readApiResponse(
              verifyRes,
              "Payment signature verification failed"
            );
            if (!verifyData.success) {
              throw new Error(verifyData.message || "Payment signature verification failed");
            }

            setIsSubmitting(false);
            navigate("/my-rides", {
              state: {
                newBookingId: bookingData.booking?._id,
                paymentVerified: true,
              },
            });
          } catch (verifyErr) {
            setIsSubmitting(false);
            if (
              verifyErr?.status === 401 ||
              /not authorized|token missing|token failed|jwt expired/i.test(verifyErr?.message || "")
            ) {
              handleAuthRequired();
              return;
            }
            setErrorMsg(
              verifyErr instanceof Error ? verifyErr.message : "Payment verification failed"
            );
          }
        },
        modal: {
          ondismiss: () => {
            setIsSubmitting(false);
            setErrorMsg("Payment popup closed before completion. You can try again.");
          },
        },
        theme: { color: "#16A34A" },
      };

      new window.Razorpay(options).open();
    } catch (err) {
      setIsSubmitting(false);
      if (
        err?.status === 401 ||
        /not authorized|token missing|token failed|jwt expired/i.test(err?.message || "")
      ) {
        handleAuthRequired();
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : "Something went wrong during checkout"
      );
    }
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

      <form
        onSubmit={handleConfirmBooking}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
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

            {location.state?.tourPackage && (
              <div
                style={{
                  padding: "0.5rem 0.75rem",
                  borderRadius: "8px",
                  backgroundColor: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  color: "#15803d",
                  fontSize: "0.8rem",
                  fontWeight: "600",
                }}
              >
                Tour Package: <strong>{location.state.tourPackage.title}</strong> ({location.state.tourPackage.durationLabel})
              </div>
            )}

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
                ₹{vehicle.dailyRate ?? 499} / day • ₹{vehicle.hourlyRate ?? 49} / hr
              </div>
              <div style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "0.2rem" }}>
                {vehicle.category} • {selectedHub?.name || "Sector 17 Plaza Hub"}
              </div>
              {location.state?.tourPackage && (
                <div
                  style={{
                    marginTop: "0.45rem",
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "0.22rem 0.6rem",
                    borderRadius: "999px",
                    backgroundColor: "#dcfce7",
                    color: "#15803d",
                    fontSize: "0.75rem",
                    fontWeight: "700",
                  }}
                >
                  Tour Package: {location.state.tourPackage.title} ({location.state.tourPackage.durationLabel})
                </div>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.25rem",
                  fontSize: "0.8rem",
                  color: "#334155",
                }}
              >
                Pickup Date
                <input
                  type="date"
                  min={todayDate}
                  value={pickupDate}
                  onChange={(e) => {
                    const nextDate = e.target.value ? clampNotPastDate(e.target.value, todayDate) : todayDate;
                    booking.setPickupDate?.(nextDate);
                    booking.setPickupTime?.(clampNotPastTimeForDate(nextDate, pickupTime));
                  }}
                  style={{
                    padding: "0.45rem 0.6rem",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.84rem",
                  }}
                />
              </label>
              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.25rem",
                  fontSize: "0.8rem",
                  color: "#334155",
                }}
              >
                Pickup Time
                <input
                  type="time"
                  min={pickupDate === todayDate ? getNowLocalTimeStr() : undefined}
                  value={pickupTime}
                  onChange={(e) =>
                    booking.setPickupTime?.(clampNotPastTimeForDate(pickupDate, e.target.value))
                  }
                  style={{
                    padding: "0.45rem 0.6rem",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.84rem",
                  }}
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
            bookingAmount={(summary?.baseRental || 0) + (summary?.helmetFare || 0)}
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

            <label
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.25rem",
                fontSize: "0.8rem",
                fontWeight: "600",
                color: "#334155",
              }}
            >
              Full Name
              <input
                type="text"
                value={riderName}
                onChange={(e) => setRiderName(e.target.value)}
                placeholder="John Doe"
                style={{
                  padding: "0.52rem 0.7rem",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "0.86rem",
                }}
              />
            </label>

            <label
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.25rem",
                fontSize: "0.8rem",
                fontWeight: "600",
                color: "#334155",
              }}
            >
              Email Address
              <input
                type="email"
                value={riderEmail}
                onChange={(e) => setRiderEmail(e.target.value)}
                placeholder="rider@example.com"
                style={{
                  padding: "0.52rem 0.7rem",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "0.86rem",
                }}
              />
            </label>

            <label
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.25rem",
                fontSize: "0.8rem",
                fontWeight: "600",
                color: "#334155",
              }}
            >
              Phone Number
              <input
                type="text"
                value={riderPhone}
                onChange={(e) => setRiderPhone(e.target.value)}
                placeholder="+91 98765 43210"
                style={{
                  padding: "0.52rem 0.7rem",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "0.86rem",
                }}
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

          {booking.vehicleCatalogError && (
            <p role="alert" style={{ margin: 0, fontSize: "0.84rem", color: "#b91c1c", fontWeight: "600" }}>
              {booking.vehicleCatalogError}
            </p>
          )}

          {errorMsg && (
            <div
              role="alert"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                flexWrap: "wrap",
                padding: needsLogin ? "0.75rem 0.9rem" : 0,
                borderRadius: needsLogin ? "10px" : 0,
                backgroundColor: needsLogin ? "#fef2f2" : "transparent",
                border: needsLogin ? "1px solid #fecaca" : "none",
                fontSize: "0.84rem",
                color: "#b91c1c",
                fontWeight: "600",
              }}
            >
              <span>{errorMsg}</span>
              {needsLogin && (
                <button
                  type="button"
                  onClick={() => navigate("/login", { state: { from: location } })}
                  style={{
                    padding: "0.42rem 0.85rem",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: "#16A34A",
                    color: "#ffffff",
                    fontSize: "0.8rem",
                    fontWeight: "700",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  Login to Continue →
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={
              !availability.available ||
              !isMongoObjectId(vehicle._id) ||
              isSubmitting ||
              booking.vehicleCatalogStatus === "loading"
            }
            style={{
              padding: "0.82rem 1.1rem",
              borderRadius: "10px",
              border: "none",
              backgroundColor:
                availability.available &&
                isMongoObjectId(vehicle._id) &&
                !isSubmitting &&
                booking.vehicleCatalogStatus !== "loading"
                  ? "#16A34A"
                  : "#cbd5e1",
              color:
                availability.available &&
                isMongoObjectId(vehicle._id) &&
                !isSubmitting &&
                booking.vehicleCatalogStatus !== "loading"
                  ? "#ffffff"
                  : "#475569",
              fontWeight: "700",
              fontSize: "0.95rem",
              cursor:
                availability.available &&
                isMongoObjectId(vehicle._id) &&
                !isSubmitting &&
                booking.vehicleCatalogStatus !== "loading"
                  ? "pointer"
                  : "not-allowed",
            }}
          >
            {isSubmitting
              ? "Processing..."
              : booking.vehicleCatalogStatus === "loading"
              ? "Loading Vehicles..."
              : !isMongoObjectId(vehicle._id)
              ? "No Backend Vehicle"
              : availability.available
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