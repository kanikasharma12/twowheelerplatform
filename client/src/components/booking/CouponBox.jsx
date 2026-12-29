/**
 * Coupon code input box for applying promotional discounts with live backend validation (PAY-02).
 */
import { useEffect, useState } from "react";
import { useBooking } from "../../context/BookingContext";
import { API_ROOT } from "../../utils/apiBase";

export default function CouponBox({ couponCode = "", setCouponCode, bookingAmount = 0 }) {
  const booking = useBooking() || {};
  const coupons = Array.isArray(booking.coupons) ? booking.coupons : [];

  const [inputVal, setInputVal] = useState(couponCode);
  useEffect(() => {
    setInputVal(couponCode);
  }, [couponCode]);
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });
  const [isChecking, setIsChecking] = useState(false);

  const handleApply = async () => {
    const clean = inputVal.trim().toUpperCase();
    if (!clean) {
      setCouponCode?.("");
      setStatusMsg({ type: "", text: "" });
      return;
    }

    setIsChecking(true);
    try {
      const response = await fetch(`${API_ROOT}/coupons/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, bookingAmount }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.success && data?.coupon) {
        const c = data.coupon;
        setCouponCode?.(clean);
        const desc =
          c.discountType === "flat"
            ? `Rs. ${c.value} flat off`
            : `${c.value}% off${c.maxDiscount ? ` (up to Rs. ${c.maxDiscount})` : ""}`;
        setStatusMsg({ type: "success", text: `${clean} applied (${desc})` });
        return;
      }
      if (data?.message) {
        setCouponCode?.("");
        setStatusMsg({ type: "error", text: data.message });
        return;
      }
    } catch {
      // Fall back to local coupon list only if server is unreachable
    } finally {
      setIsChecking(false);
    }

    const match = coupons.find((c) => String(c.code).toUpperCase() === clean);
    if (match && match.active) {
      setCouponCode?.(clean);
      const desc =
        match.discountType === "flat"
          ? `Rs. ${match.value} flat off`
          : `${match.value}% off${match.maxDiscount ? ` (up to Rs. ${match.maxDiscount})` : ""}`;
      setStatusMsg({ type: "success", text: `${clean} applied (${desc})` });
    } else if (match && !match.active) {
      setCouponCode?.("");
      setStatusMsg({ type: "error", text: `Coupon "${clean}" is currently paused by admin.` });
    } else if (coupons.length === 0 && (clean === "RIDE10" || clean === "FIRST50")) {
      setCouponCode?.(clean);
      setStatusMsg({ type: "success", text: `${clean} applied.` });
    } else {
      setCouponCode?.("");
      setStatusMsg({ type: "error", text: `Invalid coupon "${clean}". Try RIDE10 or FIRST50.` });
    }
  };

  return (
    <div
      style={{
        padding: "1rem",
        borderRadius: "10px",
        border: "1px solid #e2e8f0",
        backgroundColor: "#ffffff",
      }}
    >
      <h3 style={{ margin: "0 0 0.5rem", fontSize: "0.98rem", color: "#0f172a" }}>
        Coupon Code
      </h3>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="Try NY2027, RIDE10 or FIRST50"
          style={{
            flex: 1,
            padding: "0.48rem 0.65rem",
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            fontSize: "0.86rem",
          }}
        />
        <button
          type="button"
          onClick={handleApply}
          disabled={isChecking}
          style={{
            padding: "0.48rem 0.85rem",
            borderRadius: "6px",
            border: "none",
            backgroundColor: "#16A34A",
            color: "#ffffff",
            fontWeight: "600",
            fontSize: "0.84rem",
            cursor: isChecking ? "wait" : "pointer",
          }}
        >
          {isChecking ? "Checking..." : "Apply"}
        </button>
      </div>
      {statusMsg.text && (
        <p
          style={{
            margin: "0.4rem 0 0",
            fontSize: "0.8rem",
            color: statusMsg.type === "error" ? "#b91c1c" : "#15803d",
            fontWeight: "600",
          }}
        >
          {statusMsg.text}
        </p>
      )}
    </div>
  );
}
