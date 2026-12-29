import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const PRICE_FIELDS = [
  { key: "hourlyRate", label: "Hourly rate", min: 20, unit: "₹/hr" },
  { key: "dailyRate", label: "Daily rate", min: 100, unit: "₹/day" },
  { key: "lateFeePerHour", label: "Late fee / hr", min: 20, unit: "₹/hr" },
  { key: "gracePeriodMinutes", label: "Grace period", min: 0, unit: "min" },
  { key: "securityDeposit", label: "Security deposit", min: 0, unit: "₹", full: true },
];

const PAGE_SIZES = [10, 25, 50];

function getBaseline(vehicle) {
  const hourly = Number(vehicle.hourlyRate || 49);
  return {
    hourlyRate: hourly,
    dailyRate: Number(vehicle.dailyRate ?? Math.round((599 * hourly) / 49)),
    lateFeePerHour: Number(vehicle.lateFeePerHour ?? Math.round(hourly * 1.5)),
    gracePeriodMinutes: Number(vehicle.gracePeriodMinutes ?? 15),
    securityDeposit: Number(vehicle.securityDeposit ?? 1500),
  };
}

export default function AdminPricingTab() {
  const { staffUser } = useAuth();
  const { vehicles, updateVehiclePricing } = useBooking();
  const [drafts, setDrafts] = useState({});
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [modalDraft, setModalDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const actorRole = staffUser?.role || "admin";

  useEffect(() => {
    if (!editingVehicle) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setEditingVehicle(null);
        setModalDraft(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingVehicle]);

  const activeVehicles = useMemo(
    () => vehicles.filter((vehicle) => !vehicle.retired),
    [vehicles]
  );

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeVehicles.filter((vehicle) => {
      if (!q) return true;
      return (
        vehicle.name?.toLowerCase().includes(q) ||
        vehicle.id?.toLowerCase().includes(q) ||
        vehicle.registrationNumber?.toLowerCase().includes(q) ||
        vehicle.zone?.toLowerCase().includes(q)
      );
    });
  }, [activeVehicles, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredVehicles.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedVehicles = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredVehicles.slice(start, start + pageSize);
  }, [filteredVehicles, safePage, pageSize]);

  const getRowPricing = (vehicle) => drafts[vehicle.id] || getBaseline(vehicle);

  const isVehicleDirty = (vehicle) => {
    const draft = drafts[vehicle.id];
    if (!draft) return false;
    const base = getBaseline(vehicle);
    return PRICE_FIELDS.some(({ key }) => Number(draft[key]) !== Number(base[key]));
  };

  const openEditModal = (vehicle) => {
    setError("");
    setSuccessMsg("");
    setEditingVehicle(vehicle);
    setModalDraft({ ...getRowPricing(vehicle) });
  };

  const closeEditModal = () => {
    setEditingVehicle(null);
    setModalDraft(null);
  };

  const resetVehicleDraft = (vehicleId) => {
    setDrafts((current) => {
      if (!current[vehicleId]) return current;
      const next = { ...current };
      delete next[vehicleId];
      return next;
    });
  };

  const handleSaveModal = async (event) => {
    event.preventDefault();
    if (saving || !editingVehicle || !modalDraft) return;
    setError("");

    for (const field of PRICE_FIELDS) {
      const val = Number(modalDraft[field.key]);
      if (Number.isNaN(val) || val < field.min) {
        setError(`${field.label} must be at least ${field.min}.`);
        return;
      }
    }

    const payload = {
      hourlyRate: Number(modalDraft.hourlyRate),
      dailyRate: Number(modalDraft.dailyRate),
      lateFeePerHour: Number(modalDraft.lateFeePerHour),
      gracePeriodMinutes: Number(modalDraft.gracePeriodMinutes),
      securityDeposit: Number(modalDraft.securityDeposit),
    };

    setSaving(true);
    const result = await updateVehiclePricing(editingVehicle.id, payload, actorRole);
    setSaving(false);

    if (!result?.ok) {
      setError(result?.error || "Failed to save pricing.");
      return;
    }

    resetVehicleDraft(editingVehicle.id);
    setSuccessMsg(`Pricing saved for ${editingVehicle.name}.`);
    closeEditModal();
    window.setTimeout(() => setSuccessMsg(""), 2500);
  };

  const startIndex = filteredVehicles.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredVehicles.length);

  return (
    <section className="mr-adm-panel mra-pricing-panel">
      <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h2 className="mr-adm-panel-title">Vehicle pricing rules ({filteredVehicles.length})</h2>
          <p className="mr-adm-table-sub">
            Configure hourly/daily rates, late fees, grace windows, and refundable deposits.
          </p>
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
              placeholder="Search vehicle, reg no, ID..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Search pricing vehicles"
            />
          </div>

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
        </div>
      </div>

      {successMsg && <p className="mra-success" role="status" style={{ marginBottom: "0.85rem" }}>{successMsg}</p>}
      {error && !editingVehicle && <p className="mra-error" role="alert" style={{ marginBottom: "0.85rem" }}>{error}</p>}

      <div className="mr-adm-table-wrap mr-adm-table-wrap--pricing">
        <table className="mr-adm-table mr-adm-table--pricing">
          <thead>
            <tr>
              <th>VEHICLE</th>
              <th>HOURLY</th>
              <th>DAILY</th>
              <th>LATE FEE</th>
              <th>GRACE</th>
              <th>DEPOSIT</th>
              <th style={{ textAlign: "center" }}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {paginatedVehicles.length === 0 ? (
              <tr>
                <td colSpan={7} className="mr-adm-empty-row">
                  No active vehicles match your current search.
                </td>
              </tr>
            ) : (
              paginatedVehicles.map((vehicle) => {
                const rowPricing = getRowPricing(vehicle);
                const dirty = isVehicleDirty(vehicle);
                const zoneMeta =
                  vehicle.zone ||
                  (vehicle.coordinates?.lat != null && vehicle.coordinates?.lng != null
                    ? `${Number(vehicle.coordinates.lat).toFixed(3)}, ${Number(vehicle.coordinates.lng).toFixed(3)}`
                    : "");

                return (
                  <tr
                    key={vehicle.id}
                    style={{ backgroundColor: dirty ? "#fffbeb" : undefined }}
                  >
                    <td>
                      <div className="mra-pricing-cell-name">
                        <strong>{vehicle.name}</strong>
                        {dirty && <span className="mra-pricing-dirty-pill">Modified</span>}
                      </div>
                      <div className="mra-pricing-meta-row">
                        <span className="mra-pricing-id" title={vehicle.id}>
                          {vehicle.registrationNumber || vehicle.id}
                        </span>
                        {zoneMeta && <span className="mra-pricing-hub-pill">{zoneMeta}</span>}
                      </div>
                    </td>
                    <td>₹{rowPricing.hourlyRate}/hr</td>
                    <td>₹{rowPricing.dailyRate}/day</td>
                    <td>₹{rowPricing.lateFeePerHour}/hr</td>
                    <td>{rowPricing.gracePeriodMinutes} min</td>
                    <td>₹{rowPricing.securityDeposit}</td>
                    <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                      <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                        <button
                          type="button"
                          className="mr-adm-icon-btn mr-adm-icon-btn--view"
                          data-tooltip="Edit pricing"
                          title="Edit pricing"
                          aria-label={`Edit pricing for ${vehicle.name}`}
                          onClick={() => openEditModal(vehicle)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                          </svg>
                        </button>

                        {dirty && (
                          <button
                            type="button"
                            className="mra-pricing-reset-btn"
                            data-tooltip="Reset changes"
                            title="Reset changes"
                            aria-label={`Reset pricing for ${vehicle.name}`}
                            onClick={() => resetVehicleDraft(vehicle.id)}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="1 4 1 10 7 10" />
                              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filteredVehicles.length > 0 && (
        <div className="mra-pricing-pagination">
          <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
            Showing {startIndex}–{endIndex} of {filteredVehicles.length} vehicles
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

      {/* Edit Vehicle Pricing Modal */}
      {editingVehicle && modalDraft && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit pricing for ${editingVehicle.name}`}
          onClick={closeEditModal}
        >
          <div
            className="mr-adm-modal"
            style={{
              maxWidth: "520px",
              width: "100%",
              maxHeight: "88vh",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Edit Pricing · {editingVehicle.name}</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  {editingVehicle.registrationNumber || editingVehicle.id}
                </div>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="mr-adm-modal-close"
                aria-label="Close pricing modal"
              >
                ×
              </button>
            </div>

            <form
              id="edit-pricing-modal-form"
              onSubmit={handleSaveModal}
              style={{ overflowY: "auto", margin: "0.85rem 0", display: "flex", flexDirection: "column", gap: "0.85rem" }}
            >
              {error && <p className="mra-error" role="alert" style={{ margin: 0 }}>{error}</p>}

              <div className="mra-pricing-fields">
                {PRICE_FIELDS.map(({ key, label, min, unit, full }) => (
                  <label
                    className={`mra-field${full ? " mra-field--full" : ""}`}
                    key={key}
                  >
                    <span>{label}</span>
                    <div className="mra-input-unit-wrap">
                      <input
                        type="number"
                        min={min}
                        required
                        value={modalDraft[key]}
                        onChange={(event) =>
                          setModalDraft((prev) => ({
                            ...prev,
                            [key]: event.target.value,
                          }))
                        }
                      />
                      <span className="mra-input-unit" aria-hidden="true">
                        {unit}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </form>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={closeEditModal}>
                Cancel
              </button>
              <button
                type="submit"
                form="edit-pricing-modal-form"
                className="mr-adm-btn-primary"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save pricing"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
