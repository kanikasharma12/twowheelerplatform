import { useEffect, useState } from "react";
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
  active: true,
};

export default function AdminCouponManagementTab() {
  const { staffUser } = useAuth();
  const { coupons, addCoupon, updateCoupon, toggleCouponStatus, deleteCoupon } = useBooking();
  const [form, setForm] = useState(EMPTY_COUPON);
  const [editingCode, setEditingCode] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actorRole = staffUser?.role || "admin";

  useEffect(() => {
    if (!modalOpen && !deleteTarget) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setModalOpen(false);
        setEditingCode("");
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen, deleteTarget]);

  const openCreateModal = () => {
    setEditingCode("");
    setForm(EMPTY_COUPON);
    setError("");
    setModalOpen(true);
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
      active: coupon.active !== false,
    });
    setError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingCode("");
  };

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
    setMessage(
      editingCode
        ? `Coupon ${form.code.toUpperCase()} updated.`
        : `Coupon ${form.code.toUpperCase()} created.`
    );
    setForm(EMPTY_COUPON);
    setEditingCode("");
    setModalOpen(false);
  };

  const confirmDeleteCoupon = () => {
    if (!deleteTarget) return;
    const result = deleteCoupon(deleteTarget.code, actorRole);
    if (!result.ok) setError(result.error);
    else setMessage(`Coupon ${deleteTarget.code} deleted.`);
    setDeleteTarget(null);
  };

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && !modalOpen && <div className="mra-error" role="alert">{error}</div>}

      <section className="mr-adm-panel">
        <div className="mra-panel-heading" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2 className="mr-adm-panel-title">Offers ({coupons.length})</h2>
            <p className="mr-adm-table-sub">Usage count increments when a valid coupon is applied to a booking.</p>
          </div>
          <button
            type="button"
            className="mr-adm-btn-primary"
            onClick={openCreateModal}
          >
            + Create Coupon
          </button>
        </div>
        <div className="mr-adm-table-wrap">
          <table className="mr-adm-table">
            <thead>
              <tr><th>CODE / DISCOUNT</th><th>TERMS</th><th>VALIDITY / USAGE</th><th>STATUS</th><th>ACTIONS</th></tr>
            </thead>
            <tbody>
              {coupons.length === 0 ? (
                <tr><td className="mr-adm-empty-row" colSpan={5}>No coupons created.</td></tr>
              ) : (
                coupons.map((coupon) => (
                  <tr key={coupon.code}>
                    <td>
                      <strong>{coupon.code}</strong>
                      <div className="mr-adm-booking-id">
                        {coupon.discountType === "flat" ? `₹${coupon.value} off` : `${coupon.value}% off`}
                        {coupon.maxDiscount != null ? ` · max ₹${coupon.maxDiscount}` : ""}
                      </div>
                    </td>
                    <td>
                      {coupon.description || "—"}
                      <div className="mr-adm-booking-id">Min booking ₹{coupon.minBookingValue || 0}</div>
                    </td>
                    <td>
                      {coupon.validFrom || "Any date"} → {coupon.validUntil || "No expiry"}
                      <div className="mr-adm-booking-id">Used {coupon.usageCount || 0} time(s)</div>
                    </td>
                    <td>
                      <span className={`mr-adm-pill ${coupon.active ? "is-green" : "is-slate"}`}>
                        {coupon.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="mra-actions">
                        <button type="button" className="mr-adm-view-btn" onClick={() => editCoupon(coupon)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="mr-adm-view-btn"
                          onClick={() => toggleCouponStatus(coupon.code, actorRole)}
                        >
                          {coupon.active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          className="mra-btn-danger"
                          onClick={() => setDeleteTarget(coupon)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingCode ? `Edit coupon ${editingCode}` : "Create coupon"}
          onClick={closeModal}
        >
          <div
            className="mr-adm-modal"
            style={{
              maxWidth: "640px",
              width: "100%",
              maxHeight: "88vh",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>
                  {editingCode ? `Edit Coupon · ${editingCode}` : "Create Coupon"}
                </h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  Configure discount, minimum order amount, cap, and validity dates.
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="mr-adm-modal-close"
                aria-label="Close coupon modal"
              >
                ×
              </button>
            </div>

            <form
              id="coupon-modal-form"
              onSubmit={submitCoupon}
              style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}
            >
              {error && <div className="mra-error" role="alert" style={{ marginBottom: "0.75rem" }}>{error}</div>}
              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Coupon Code</span>
                  <input
                    required
                    maxLength={24}
                    value={form.code}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, code: event.target.value.toUpperCase() }))
                    }
                    placeholder="e.g. WEEKEND20"
                  />
                </label>
                <label className="mra-field">
                  <span>Discount Type</span>
                  <select
                    value={form.discountType}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, discountType: event.target.value }))
                    }
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="flat">Flat amount (₹)</option>
                  </select>
                </label>
                <label className="mra-field">
                  <span>Discount Value</span>
                  <input
                    required
                    type="number"
                    min="1"
                    max={form.discountType === "percent" ? 100 : undefined}
                    value={form.value}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, value: event.target.value }))
                    }
                  />
                </label>
                <label className="mra-field">
                  <span>Min Order Amount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.minBookingValue}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, minBookingValue: event.target.value }))
                    }
                  />
                </label>
                <label className="mra-field">
                  <span>Max Discount Cap (₹, optional)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.maxDiscount}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, maxDiscount: event.target.value }))
                    }
                  />
                </label>
                <label className="mra-field">
                  <span>Offer Description</span>
                  <input
                    value={form.description}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, description: event.target.value }))
                    }
                    placeholder="New rider weekend offer"
                  />
                </label>
                <label className="mra-field">
                  <span>Start Date</span>
                  <input
                    type="date"
                    value={form.validFrom}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, validFrom: event.target.value }))
                    }
                  />
                </label>
                <label className="mra-field">
                  <span>End Date</span>
                  <input
                    type="date"
                    value={form.validUntil}
                    onChange={(event) =>
                      setForm((draft) => ({ ...draft, validUntil: event.target.value }))
                    }
                  />
                </label>
              </div>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  marginTop: "0.85rem",
                  fontSize: "0.86rem",
                  fontWeight: 600,
                  color: "#334155",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(form.active)}
                  onChange={(event) =>
                    setForm((draft) => ({ ...draft, active: event.target.checked }))
                  }
                />
                Active (available for customer checkout)
              </label>
            </form>

            <div className="mr-adm-modal-foot">
              <button
                type="submit"
                form="coupon-modal-form"
                className="mr-adm-btn-primary"
                style={{ width: "100%" }}
              >
                {editingCode ? "Save Coupon Changes" : "Create Coupon"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Delete coupon ${deleteTarget.code}`}
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="mr-adm-modal"
            style={{ maxWidth: "460px", width: "100%", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Delete Coupon</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  {deleteTarget.code}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="mr-adm-modal-close"
                aria-label="Close delete coupon modal"
              >
                ×
              </button>
            </div>

            <p className="mr-adm-table-sub" style={{ margin: "0.85rem 0" }}>
              Are you sure you want to delete coupon <strong>{deleteTarget.code}</strong>?
            </p>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="mra-btn-danger" onClick={confirmDeleteCoupon}>
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
