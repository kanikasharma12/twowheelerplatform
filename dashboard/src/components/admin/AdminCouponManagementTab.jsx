import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const EMPTY_COUPON = {
  code: "",
  discountType: "percent",
  value: 10,
  maxDiscount: "",
  minBookingValue: 0,
  validFrom: "",
  validUntil: "",
  description: "",
};

export default function AdminCouponManagementTab() {
  const { staffUser } = useAuth();
  const { coupons, addCoupon, updateCoupon, toggleCouponStatus, deleteCoupon } = useBooking();
  const [form, setForm] = useState(EMPTY_COUPON);
  const [editingCode, setEditingCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actorRole = staffUser?.role || "admin";

  const submitCoupon = (event) => {
    event.preventDefault();
    const result = editingCode
      ? updateCoupon(editingCode, form, actorRole)
      : addCoupon(form, actorRole);
    if (!result.ok) {
      setError(result.error);
      setMessage("");
      return;
    }
    setError("");
    setMessage(editingCode ? `Coupon ${form.code.toUpperCase()} updated.` : `Coupon ${form.code.toUpperCase()} created.`);
    setForm(EMPTY_COUPON);
    setEditingCode("");
  };

  const editCoupon = (coupon) => {
    setEditingCode(coupon.code);
    setForm({
      code: coupon.code,
      discountType: coupon.discountType,
      value: coupon.value,
      maxDiscount: coupon.maxDiscount ?? "",
      minBookingValue: coupon.minBookingValue ?? 0,
      validFrom: coupon.validFrom || "",
      validUntil: coupon.validUntil || "",
      description: coupon.description || "",
    });
    setError("");
  };

  const removeCoupon = (coupon) => {
    if (!window.confirm(`Delete coupon ${coupon.code}?`)) return;
    const result = deleteCoupon(coupon.code, actorRole);
    if (!result.ok) setError(result.error);
    else setMessage(`Coupon ${coupon.code} deleted.`);
  };

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && <div className="mra-error" role="alert">{error}</div>}
      <section className="mr-adm-panel">
        <div className="mra-panel-heading">
          <div>
            <h2 className="mr-adm-panel-title">{editingCode ? `Edit ${editingCode}` : "Create a coupon or offer"}</h2>
            <p className="mr-adm-table-sub">Configure discount, minimum booking value, cap, and validity dates.</p>
          </div>
        </div>
        <form className="mra-form" onSubmit={submitCoupon}>
          <div className="mra-form-grid">
            <label className="mra-field"><span>Coupon code</span><input required maxLength={24} value={form.code} onChange={(event) => setForm((draft) => ({ ...draft, code: event.target.value.toUpperCase() }))} /></label>
            <label className="mra-field"><span>Discount type</span><select value={form.discountType} onChange={(event) => setForm((draft) => ({ ...draft, discountType: event.target.value }))}><option value="percent">Percentage (%)</option><option value="flat">Flat amount (₹)</option></select></label>
            <label className="mra-field"><span>Discount value</span><input required type="number" min="1" max={form.discountType === "percent" ? 100 : undefined} value={form.value} onChange={(event) => setForm((draft) => ({ ...draft, value: event.target.value }))} /></label>
            <label className="mra-field"><span>Maximum discount (₹, optional)</span><input type="number" min="0" value={form.maxDiscount} onChange={(event) => setForm((draft) => ({ ...draft, maxDiscount: event.target.value }))} /></label>
            <label className="mra-field"><span>Minimum booking value (₹)</span><input type="number" min="0" value={form.minBookingValue} onChange={(event) => setForm((draft) => ({ ...draft, minBookingValue: event.target.value }))} /></label>
            <label className="mra-field"><span>Valid from</span><input type="date" value={form.validFrom} onChange={(event) => setForm((draft) => ({ ...draft, validFrom: event.target.value }))} /></label>
            <label className="mra-field"><span>Valid until</span><input type="date" value={form.validUntil} onChange={(event) => setForm((draft) => ({ ...draft, validUntil: event.target.value }))} /></label>
            <label className="mra-field"><span>Offer description</span><input value={form.description} onChange={(event) => setForm((draft) => ({ ...draft, description: event.target.value }))} placeholder="New rider weekend offer" /></label>
          </div>
          <div className="mra-actions">
            <button type="submit" className="mr-adm-btn-primary">{editingCode ? "Save changes" : "Create coupon"}</button>
            {editingCode && <button type="button" className="mr-adm-btn-secondary" onClick={() => { setEditingCode(""); setForm(EMPTY_COUPON); }}>Cancel edit</button>}
          </div>
        </form>
      </section>

      <section className="mr-adm-panel">
        <div className="mra-panel-heading">
          <div>
            <h2 className="mr-adm-panel-title">Offers ({coupons.length})</h2>
            <p className="mr-adm-table-sub">Usage count increments when a valid coupon is applied to a booking.</p>
          </div>
        </div>
        <div className="mr-adm-table-wrap">
          <table className="mr-adm-table">
            <thead><tr><th>CODE / DISCOUNT</th><th>TERMS</th><th>VALIDITY / USAGE</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
            <tbody>
              {coupons.length === 0 ? <tr><td className="mr-adm-empty-row" colSpan={5}>No coupons created.</td></tr> : coupons.map((coupon) => (
                <tr key={coupon.code}>
                  <td><strong>{coupon.code}</strong><div className="mr-adm-booking-id">{coupon.discountType === "flat" ? `₹${coupon.value} off` : `${coupon.value}% off`}{coupon.maxDiscount != null ? ` · max ₹${coupon.maxDiscount}` : ""}</div></td>
                  <td>{coupon.description || "—"}<div className="mr-adm-booking-id">Min booking ₹{coupon.minBookingValue || 0}</div></td>
                  <td>{coupon.validFrom || "Any date"} → {coupon.validUntil || "No expiry"}<div className="mr-adm-booking-id">Used {coupon.usageCount || 0} time(s)</div></td>
                  <td><span className={`mr-adm-pill ${coupon.active ? "is-green" : "is-slate"}`}>{coupon.active ? "Active" : "Inactive"}</span></td>
                  <td><div className="mra-actions">
                    <button type="button" className="mr-adm-view-btn" onClick={() => editCoupon(coupon)}>Edit</button>
                    <button type="button" className="mr-adm-view-btn" onClick={() => toggleCouponStatus(coupon.code, actorRole)}>{coupon.active ? "Deactivate" : "Activate"}</button>
                    <button type="button" className="mra-btn-danger" onClick={() => removeCoupon(coupon)}>Delete</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
