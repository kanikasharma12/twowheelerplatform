/**
 * Admin Pricing & Coupon Management tab for configuring hourly/daily rates,
 * late fee/hr, grace period, and security deposit per vehicle (BR-10),
 * and creating/toggling promotional coupon codes (Section 8).
 */
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

export default function AdminPricingCouponsTab() {
  const { user } = useAuth();
  const {
    vehicles,
    coupons,
    updateVehiclePricing,
    addCoupon,
    toggleCouponStatus,
  } = useBooking();

  const [pricingDrafts, setPricingDrafts] = useState({});
  const [savedId, setSavedId] = useState("");
  const [couponForm, setCouponForm] = useState({
    code: "",
    discountType: "percent",
    value: 15,
    maxDiscount: 200,
    description: "",
  });
  const [couponMsg, setCouponMsg] = useState("");

  const getDraft = (veh) =>
    pricingDrafts[veh.id] || {
      hourlyRate: veh.hourlyRate,
      dailyRate: veh.dailyRate ?? Math.round((599 * veh.hourlyRate) / 49),
      lateFeePerHour: veh.lateFeePerHour ?? Math.round(veh.hourlyRate * 1.5),
      gracePeriodMinutes: veh.gracePeriodMinutes ?? 15,
      securityDeposit: veh.securityDeposit ?? 1500,
    };

  const setField = (veh, field, val) => {
    const current = getDraft(veh);
    setPricingDrafts((prev) => ({
      ...prev,
      [veh.id]: {
        ...current,
        [field]: Number(val),
      },
    }));
  };

  const handleSavePricing = (veh) => {
    const draft = getDraft(veh);
    updateVehiclePricing(veh.id, draft, user.role);
    setSavedId(veh.id);
    setTimeout(() => setSavedId(""), 2000);
  };

  const handleCreateCoupon = (e) => {
    e.preventDefault();
    const res = addCoupon(couponForm, user.role);
    if (!res.ok) {
      setCouponMsg(res.error);
      return;
    }
    setCouponMsg(`Coupon ${res.coupon.code} created and activated.`);
    setCouponForm({
      code: "",
      discountType: "percent",
      value: 15,
      maxDiscount: 200,
      description: "",
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Per-Vehicle Pricing Table (BR-10) */}
      <div
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: "10px",
          backgroundColor: "#ffffff",
          overflowX: "auto",
        }}
      >
        <div style={{ padding: "0.9rem 1rem", borderBottom: "1px solid #e2e8f0" }}>
          <strong style={{ color: "#0f172a", fontSize: "1.02rem" }}>
            Vehicle Pricing, Late Fee & Deposit Configuration (BR-10)
          </strong>
          <div style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "0.2rem" }}>
            Adjust hourly rate, 24h daily rate, post-grace late fee/hr, grace period (mins), and refundable security deposit.
          </div>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
          <thead>
            <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
              <th style={{ padding: "0.7rem 0.85rem" }}>Vehicle</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>1h Rate (Rs.)</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>24h Daily (Rs.)</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Late Fee/hr (Rs.)</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Grace (mins)</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Deposit (Rs.)</th>
              <th style={{ padding: "0.7rem 0.85rem" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((veh) => {
              const draft = getDraft(veh);
              return (
                <tr key={veh.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "0.7rem 0.85rem", fontWeight: "600", color: "#0f172a" }}>
                    {veh.name}
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <input
                      type="number"
                      min="20"
                      value={draft.hourlyRate}
                      onChange={(e) => setField(veh, "hourlyRate", e.target.value)}
                      style={{ width: "72px", padding: "0.32rem 0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                    />
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <input
                      type="number"
                      min="100"
                      value={draft.dailyRate}
                      onChange={(e) => setField(veh, "dailyRate", e.target.value)}
                      style={{ width: "78px", padding: "0.32rem 0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                    />
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <input
                      type="number"
                      min="20"
                      value={draft.lateFeePerHour}
                      onChange={(e) => setField(veh, "lateFeePerHour", e.target.value)}
                      style={{ width: "72px", padding: "0.32rem 0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                    />
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={draft.gracePeriodMinutes}
                      onChange={(e) => setField(veh, "gracePeriodMinutes", e.target.value)}
                      style={{ width: "64px", padding: "0.32rem 0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                    />
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={draft.securityDeposit}
                      onChange={(e) => setField(veh, "securityDeposit", e.target.value)}
                      style={{ width: "80px", padding: "0.32rem 0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                    />
                  </td>
                  <td style={{ padding: "0.7rem 0.85rem" }}>
                    <button
                      type="button"
                      onClick={() => handleSavePricing(veh)}
                      style={{
                        padding: "0.36rem 0.75rem",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: savedId === veh.id ? "#15803d" : "#16A34A",
                        color: "#ffffff",
                        fontWeight: "600",
                        fontSize: "0.8rem",
                        cursor: "pointer",
                      }}
                    >
                      {savedId === veh.id ? "Saved ✓" : "Save Rules"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Coupon Management */}
      <div
        style={{
          padding: "1.1rem",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
          display: "flex",
          flexDirection: "column",
          gap: "0.9rem",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "1.02rem", color: "#0f172a" }}>
          Coupon & Promo Management
        </h2>

        <form
          onSubmit={handleCreateCoupon}
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: "0.6rem", alignItems: "end" }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Coupon Code *
            <input
              type="text"
              value={couponForm.code}
              onChange={(e) => setCouponForm((p) => ({ ...p, code: e.target.value }))}
              placeholder="e.g. WEEKEND20"
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Discount Type
            <select
              value={couponForm.discountType}
              onChange={(e) => setCouponForm((p) => ({ ...p, discountType: e.target.value }))}
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            >
              <option value="percent">Percentage (%)</option>
              <option value="flat">Flat Amount (Rs.)</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Value
            <input
              type="number"
              min="1"
              value={couponForm.value}
              onChange={(e) => setCouponForm((p) => ({ ...p, value: Number(e.target.value) }))}
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Description
            <input
              type="text"
              value={couponForm.description}
              onChange={(e) => setCouponForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Weekend ride offer"
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </label>
          <button
            type="submit"
            style={{
              padding: "0.48rem 0.85rem",
              borderRadius: "6px",
              border: "none",
              backgroundColor: "#16A34A",
              color: "#ffffff",
              fontWeight: "600",
              fontSize: "0.84rem",
              cursor: "pointer",
            }}
          >
            + Create Coupon
          </button>
        </form>

        {couponMsg && (
          <div style={{ fontSize: "0.82rem", color: "#16A34A", fontWeight: "600" }}>
            {couponMsg}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.65rem" }}>
          {coupons.map((c) => (
            <div
              key={c.code}
              style={{
                padding: "0.75rem",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
                backgroundColor: c.active ? "#f0fdf4" : "#f8fafc",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <div>
                <div style={{ fontWeight: "700", fontSize: "0.9rem", color: "#0f172a" }}>
                  {c.code} •{" "}
                  <span style={{ color: "#16A34A" }}>
                    {c.discountType === "flat" ? `Rs. ${c.value} off` : `${c.value}% off`}
                  </span>
                </div>
                <div style={{ fontSize: "0.76rem", color: "#64748b" }}>{c.description}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleCouponStatus(c.code, user.role)}
                style={{
                  padding: "0.3rem 0.6rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: c.active ? "#dcfce7" : "#fee2e2",
                  color: c.active ? "#166534" : "#991b1b",
                  fontWeight: "700",
                  fontSize: "0.74rem",
                  cursor: "pointer",
                }}
              >
                {c.active ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
