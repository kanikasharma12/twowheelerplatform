import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const PAGE_SIZES = [10, 25, 50];
const STATUS_FILTERS = [
  ["All", "All Statuses"],
  ["Active", "Active"],
  ["Inactive", "Inactive"],
];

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
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const actorRole = staffUser?.role || "admin";

  const filteredCoupons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return coupons.filter((coupon) => {
      const isActive = coupon.active !== false;
      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" && isActive) ||
        (statusFilter === "Inactive" && !isActive);
      const matchesQuery =
        !q ||
        coupon.code?.toLowerCase().includes(q) ||
        coupon.description?.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [coupons, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCoupons.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCoupons = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCoupons.slice(start, start + pageSize);
  }, [filteredCoupons, safePage, pageSize]);

  const startIndex = filteredCoupons.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredCoupons.length);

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

  const submitCoupon = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const result = editingCode
      ? await updateCoupon(editingCode, form, actorRole)
      : await addCoupon(form, actorRole);
    setIsSaving(false);
    if (!result?.ok) {
      setError(result?.error || "Failed to save coupon.");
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

  const confirmDeleteCoupon = async () => {
    if (!deleteTarget || isSaving) return;
    setIsSaving(true);
    const result = await deleteCoupon(deleteTarget.code, actorRole);
    setIsSaving(false);
    if (!result?.ok) {
      setError(result?.error || "Failed to delete coupon.");
      setMessage("");
    } else {
      setError("");
      setMessage(`Coupon ${deleteTarget.code} deleted.`);
    }
    setDeleteTarget(null);
  };

  return (
    <div className="mra-stack">
      {message && <div className="mra-success" role="status">{message}</div>}
      {error && !modalOpen && <div className="mra-error" role="alert">{error}</div>}

      <section className="mr-adm-panel">
        <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2 className="mr-adm-panel-title">Offers ({filteredCoupons.length})</h2>
            <p className="mr-adm-table-sub">Usage count increments when a valid coupon is applied to a booking.</p>
          </div>

          <div className="mr-adm-table-controls">
            <div className="mr-adm-search-wrap">
              <span className="mr-adm-search-ico" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </span>
              <input
                type="text"
                className="mr-adm-search-input"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search code or terms..."
                aria-label="Search coupons"
              />
            </div>

            <select
              className="mr-adm-filter-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter coupons by status"
            >
              {STATUS_FILTERS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>

            <select
              className="mr-adm-filter-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              aria-label="Rows per page"
              title="Rows per page"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="mr-adm-btn-primary"
              onClick={openCreateModal}
            >
              + Create Coupon
            </button>
          </div>
        </div>

        <div className="mr-adm-table-wrap mr-adm-table-wrap--coupons">
          <table className="mr-adm-table mr-adm-table--coupons">
            <thead>
              <tr>
                <th>CODE / DISCOUNT</th>
                <th>TERMS</th>
                <th style={{ textAlign: "center" }}>VALIDITY / USAGE</th>
                <th style={{ textAlign: "center" }}>STATUS</th>
                <th style={{ textAlign: "center" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {paginatedCoupons.length === 0 ? (
                <tr><td className="mr-adm-empty-row" colSpan={5}>No coupons match your filter.</td></tr>
              ) : (
                paginatedCoupons.map((coupon) => (
                  <tr key={coupon.code}>
                    <td className="mra-coupon-num">
                      <strong>{coupon.code}</strong>
                      <div className="mra-coupon-sub">
                        {coupon.discountType === "flat" ? `₹${coupon.value} off` : `${coupon.value}% off`}
                        {coupon.maxDiscount != null ? ` · max ₹${coupon.maxDiscount}` : ""}
                      </div>
                    </td>
                    <td className="mra-coupon-num">
                      <div>{coupon.description || "—"}</div>
                      <div className="mra-coupon-sub">Min booking ₹{coupon.minBookingValue || 0}</div>
                    </td>
                    <td className="mra-coupon-num" style={{ textAlign: "center" }}>
                      <div>{coupon.validFrom || "Any date"} → {coupon.validUntil || "No expiry"}</div>
                      <div className="mra-coupon-sub">Used {coupon.usageCount || 0} time(s)</div>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span className={`mr-adm-pill mra-coupon-pill ${coupon.active ? "is-green" : "is-slate"}`}>
                        {coupon.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                      <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                        <button
                          type="button"
                          className="mr-adm-icon-btn mr-adm-icon-btn--view"
                          data-tooltip="Edit coupon"
                          title="Edit coupon"
                          aria-label={`Edit coupon ${coupon.code}`}
                          onClick={() => editCoupon(coupon)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          className={`mr-adm-icon-btn ${coupon.active ? "mr-adm-icon-btn--retire" : "mr-adm-icon-btn--history"}`}
                          data-tooltip={coupon.active ? "Deactivate coupon" : "Activate coupon"}
                          title={coupon.active ? "Deactivate coupon" : "Activate coupon"}
                          aria-label={`${coupon.active ? "Deactivate" : "Activate"} coupon ${coupon.code}`}
                          disabled={isSaving}
                          onClick={async () => {
                        if (isSaving) return;
                        setIsSaving(true);
                        const res = await toggleCouponStatus(coupon.code, actorRole);
                        setIsSaving(false);
                        if (res && !res.ok) {
                          setError(res.error || "Failed to update coupon status.");
                        }
                      }}
                        >
                          {coupon.active ? (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="6" y="4" width="4" height="16" rx="1" />
                              <rect x="14" y="4" width="4" height="16" rx="1" />
                            </svg>
                          ) : (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                              <line x1="12" y1="2" x2="12" y2="12" />
                            </svg>
                          )}
                        </button>

                        <button
                          type="button"
                          className="mr-adm-icon-btn mr-adm-icon-btn--cancel"
                          data-tooltip="Delete coupon"
                          title="Delete coupon"
                          aria-label={`Delete coupon ${coupon.code}`}
                          onClick={() => setDeleteTarget(coupon)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filteredCoupons.length > 0 && (
          <div className="mra-pricing-pagination">
            <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
              Showing {startIndex}–{endIndex} of {filteredCoupons.length} coupons
            </span>
            <div className="mra-actions">
              <button
                type="button"
                className="mr-adm-btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#334155" }}>
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                className="mr-adm-btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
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
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : editingCode ? "Save Coupon Changes" : "Create Coupon"}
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
