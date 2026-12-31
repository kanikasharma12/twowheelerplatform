import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import {
  handleVehicleImageError,
  resolveVehicleImageSrc,
} from "../../utils/vehicleImageFallback";

const DOCUMENT_TYPES = [
  ["rc", "RC document"],
  ["insurance", "Insurance document"],
  ["puc", "PUC document"],
];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const VEHICLE_CATEGORIES = ["Scooter", "Commuter", "Sports", "Cruiser", "Touring", "Electric"];
const EMPTY_VEHICLE = {
  name: "",
  brand: "",
  registrationNumber: "",
  category: "Scooter",
  fuelType: "Petrol",
  transmission: "Automatic",
  hubId: "",
  hourlyRate: 49,
  dailyRate: 499,
  securityDeposit: 1000,
  imageUrl: "",
  fuelPolicy: "",
  documents: {},
  photos: [],
};

function readFile(file) {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_FILE_SIZE) {
      reject(new Error(`${file.name} is larger than the 5 MB upload limit.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, dataUrl: reader.result });
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function AssetFields({ value, onChange, idPrefix }) {
  return (
    <div className="mra-asset-fields">
      {DOCUMENT_TYPES.map(([key, label]) => (
        <label key={key} className="mra-field">
          <span>{label}</span>
          <input
            type="file"
            accept=".pdf,image/*"
            onChange={(event) => onChange(key, event.target.files?.[0] || null)}
            aria-label={label}
          />
          {value.documents?.[key] && (
            <a
              href={value.documents[key].dataUrl}
              target="_blank"
              rel="noreferrer"
              className="mra-file-link"
            >
              {value.documents[key].name}
            </a>
          )}
        </label>
      ))}
      <label className="mra-field">
        <span>Vehicle photos</span>
        <input
          id={`${idPrefix}-photos`}
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => onChange("photos", Array.from(event.target.files || []))}
          aria-label="Vehicle photos"
        />
        <small>{value.photos?.length || 0} photo(s) attached</small>
      </label>
    </div>
  );
}

export default function AdminVehiclesTab() {
  const { staffUser } = useAuth();
  const { hubs, vehicles, vehiclesLoading, addVehicle, updateVehicle, setVehicleStatus, deleteVehicle } = useBooking();
  const actorRole = staffUser?.role || "admin";

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formDraft, setFormDraft] = useState({
    ...EMPTY_VEHICLE,
    hubId: hubs[0]?.id || "HUB-01",
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [viewTarget, setViewTarget] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [fuelFilter, setFuelFilter] = useState("All");
  const [hubFilter, setHubFilter] = useState("All");
  const [docsFilter, setDocsFilter] = useState("All");

  const filterOptions = useMemo(() => {
    const categories = new Set();
    const fuels = new Set();
    const hubNames = new Set();
    const statuses = new Set(["Available", "Booked", "Maintenance", "Retired"]);
    for (const v of vehicles) {
      if (v.category) categories.add(v.category);
      if (v.fuelType) fuels.add(v.fuelType);
      const hName = String(v.hubName || v.hub || "").trim();
      if (hName) hubNames.add(hName);
      const st = v.retired ? "Retired" : v.maintenance ? "Maintenance" : v.available ? "Available" : "Booked";
      statuses.add(st);
    }
    return {
      statuses: ["All", ...Array.from(statuses)],
      categories: ["All", ...Array.from(categories).sort()],
      fuels: ["All", ...Array.from(fuels).sort()],
      hubs: ["All", ...Array.from(hubNames).sort()],
    };
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      const vHub = String(v.hubName || v.hub || "").trim();
      const vStatus = v.retired
        ? "Retired"
        : v.maintenance
        ? "Maintenance"
        : v.available
        ? "Available"
        : "Booked";
      const uploadedDocsCount = DOCUMENT_TYPES.filter(([key]) =>
        Boolean(v.documents?.[key])
      ).length;

      if (statusFilter !== "All" && vStatus !== statusFilter) return false;
      if (categoryFilter !== "All" && v.category !== categoryFilter) return false;
      if (fuelFilter !== "All" && v.fuelType !== fuelFilter) return false;
      if (hubFilter !== "All" && vHub !== hubFilter) return false;
      if (docsFilter === "Complete" && uploadedDocsCount !== 3) return false;
      if (docsFilter === "Missing Docs" && uploadedDocsCount === 3) return false;

      if (q) {
        const hay = [v.name, v.brand, v.registrationNumber, vHub]
          .map((item) => String(item || "").toLowerCase())
          .join(" ");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vehicles, searchQuery, statusFilter, categoryFilter, fuelFilter, hubFilter, docsFilter]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      statusFilter !== "All" ||
      categoryFilter !== "All" ||
      fuelFilter !== "All" ||
      hubFilter !== "All" ||
      docsFilter !== "All"
  );

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setCategoryFilter("All");
    setFuelFilter("All");
    setHubFilter("All");
    setDocsFilter("All");
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filteredVehicles.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedVehicles = filteredVehicles.slice((safePage - 1) * pageSize, safePage * pageSize);
  const [actionMessage, setActionMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!vehicleModalOpen && !deleteTarget && !viewTarget) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setVehicleModalOpen(false);
        setEditingId(null);
        setDeleteTarget(null);
        setViewTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [vehicleModalOpen, deleteTarget, viewTarget]);

  const updateAsset = async (key, fileOrFiles) => {
    setUploadError("");
    try {
      if (key === "photos") {
        const photos = await Promise.all(fileOrFiles.map(readFile));
        setFormDraft((current) => ({ ...current, photos: [...(current.photos || []), ...photos] }));
        return;
      }
      if (!fileOrFiles) return;
      const document = await readFile(fileOrFiles);
      setFormDraft((current) => ({
        ...current,
        documents: { ...(current.documents || {}), [key]: document },
      }));
    } catch (error) {
      setUploadError(error.message);
    }
  };

  const openAddModal = () => {
    setUploadError("");
    setActionMessage("");
    setEditingId(null);
    setFormDraft({ ...EMPTY_VEHICLE, hubId: hubs[0]?.id || "HUB-01" });
    setVehicleModalOpen(true);
  };

  const openEditModal = (vehicle) => {
    setUploadError("");
    setActionMessage("");
    setEditingId(vehicle.id);
    setFormDraft({
      name: vehicle.name,
      brand: vehicle.brand || "",
      registrationNumber: vehicle.registrationNumber || "",
      category: vehicle.category,
      fuelType: vehicle.fuelType,
      transmission: vehicle.transmission || "Automatic",
      hubId: vehicle.hubId,
      hourlyRate: vehicle.hourlyRate ?? 49,
      dailyRate: vehicle.dailyRate ?? 499,
      securityDeposit: vehicle.securityDeposit ?? 1000,
      imageUrl: vehicle.image || "",
      fuelPolicy: vehicle.fuelPolicy || "",
      documents: vehicle.documents || {},
      photos: vehicle.photos || [],
    });
    setVehicleModalOpen(true);
  };

  const closeVehicleModal = () => {
    setVehicleModalOpen(false);
    setEditingId(null);
  };

  const isValidImageUrl = (value) => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return true;
    if (trimmed.startsWith("/") || trimmed.startsWith("./")) return true;
    if (/^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  };

  const handleSaveVehicle = async (event) => {
    event.preventDefault();
    setUploadError("");
    setActionMessage("");
    if (!formDraft.name.trim()) {
      setUploadError("Vehicle name is required.");
      return;
    }
    if (!isValidImageUrl(formDraft.imageUrl)) {
      setUploadError("Please enter a valid image URL (https://, http://, /path, or image data URL).");
      return;
    }

    setIsSaving(true);
    const result = editingId
      ? await updateVehicle(editingId, formDraft, actorRole)
      : await addVehicle(formDraft, actorRole);
    setIsSaving(false);

    if (!result?.ok) {
      setUploadError(result?.error || "Could not save vehicle.");
      return;
    }

    setActionMessage(editingId ? "Vehicle updated successfully." : "Vehicle created successfully.");
    closeVehicleModal();
  };

  const retireVehicle = async (vehicle) => {
    if (isSaving) return;
    setUploadError("");
    setActionMessage("");
    setIsSaving(true);
    if (vehicle.retired) {
      const res = await setVehicleStatus(vehicle.id, "Available", actorRole);
      setIsSaving(false);
      if (!res?.ok) setUploadError(res?.error || "Could not restore vehicle.");
      else setActionMessage("Vehicle restored successfully.");
      return;
    }
    const res = await setVehicleStatus(vehicle.id, "Retired", actorRole);
    setIsSaving(false);
    if (!res?.ok) setUploadError(res?.error || "Could not retire vehicle.");
    else setActionMessage("Vehicle retired successfully.");
  };

  const confirmDeleteVehicle = async () => {
    if (!deleteTarget) return;
    setUploadError("");
    setActionMessage("");
    setIsSaving(true);
    const res = await deleteVehicle(deleteTarget.id, actorRole);
    setIsSaving(false);
    if (!res?.ok) {
      setUploadError(res?.error || "Could not delete vehicle.");
      setDeleteTarget(null);
      return;
    }
    setActionMessage("Vehicle deleted successfully.");
    setDeleteTarget(null);
  };

  return (
    <div className="mra-stack">
      <header className="mra-canvas-header">
        <div className="mra-canvas-header-left">
          <div className="mra-canvas-kicker">{vehicles.length} VEHICLES</div>
          <h2 className="mra-canvas-title">Fleet Inventory</h2>
          <p className="mra-canvas-sub">
            Add new two-wheelers, edit specifications, manage documents, or retire vehicles from the catalog.
          </p>
        </div>
        <button type="button" className="mr-adm-btn-primary" onClick={openAddModal}>
          + Add Vehicle
        </button>
      </header>
      {actionMessage && <p className="mra-success" role="status" style={{ margin: 0 }}>{actionMessage}</p>}
      {uploadError && !vehicleModalOpen && <p className="mra-error" role="alert" style={{ margin: 0 }}>{uploadError}</p>}

      <section className="mr-adm-panel mra-fleet-filter-bar" aria-label="Filter vehicles">
        <div className="mr-adm-search-wrap mra-fleet-search">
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
            placeholder="Search name, reg no, hub..."
            aria-label="Search fleet vehicles"
          />
        </div>

        <select
          className="mr-adm-filter-select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
          aria-label="Filter by status"
        >
          {filterOptions.statuses.map((st) => (
            <option key={st} value={st}>
              {st === "All" ? "All Statuses" : st}
            </option>
          ))}
        </select>

        <select
          className="mr-adm-filter-select"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setCurrentPage(1);
          }}
          aria-label="Filter by category"
        >
          {filterOptions.categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === "All" ? "All Types" : cat}
            </option>
          ))}
        </select>

        <select
          className="mr-adm-filter-select"
          value={fuelFilter}
          onChange={(e) => {
            setFuelFilter(e.target.value);
            setCurrentPage(1);
          }}
          aria-label="Filter by fuel"
        >
          {filterOptions.fuels.map((f) => (
            <option key={f} value={f}>
              {f === "All" ? "All Fuel" : f}
            </option>
          ))}
        </select>

        <select
          className="mr-adm-filter-select"
          value={hubFilter}
          onChange={(e) => {
            setHubFilter(e.target.value);
            setCurrentPage(1);
          }}
          aria-label="Filter by hub"
        >
          {filterOptions.hubs.map((h) => (
            <option key={h} value={h}>
              {h === "All" ? "All Hubs" : h}
            </option>
          ))}
        </select>

        <select
          className="mr-adm-filter-select"
          value={docsFilter}
          onChange={(e) => {
            setDocsFilter(e.target.value);
            setCurrentPage(1);
          }}
          aria-label="Filter by documents"
        >
          <option value="All">All Docs</option>
          <option value="Complete">Complete (3/3)</option>
          <option value="Missing Docs">Missing Docs</option>
        </select>

        {hasActiveFilters && (
          <div className="mra-fleet-filter-meta">
            <button type="button" className="mr-adm-btn-secondary mra-fleet-reset-btn" onClick={resetFilters}>
              Reset
            </button>
          </div>
        )}
      </section>

      {!vehiclesLoading && filteredVehicles.length === 0 ? (
        <section className="mr-adm-panel mra-fleet-empty-card">
          <h3 style={{ margin: "0 0 0.35rem", fontSize: "1rem", color: "#0f172a" }}>
            {hasActiveFilters ? "No vehicles match the selected filters" : "No vehicles in inventory yet"}
          </h3>
          <p className="mr-adm-table-sub" style={{ margin: "0 0 0.9rem" }}>
            {hasActiveFilters
              ? "Try clearing or adjusting your search, hub, status, or document filters."
              : "Click + Add Vehicle above to add your first two-wheeler."}
          </p>
          {hasActiveFilters && (
            <button type="button" className="mr-adm-btn-secondary" onClick={resetFilters}>
              Reset Filters
            </button>
          )}
        </section>
      ) : (
      <section className="mra-vehicle-grid" aria-label="Vehicle inventory">
        {vehiclesLoading && vehicles.length === 0 ? (
          <p className="mra-muted">Loading vehicles from backend...</p>
        ) : null}
        {pagedVehicles.map((vehicle) => {
          const uploadedDocsCount = DOCUMENT_TYPES.filter(([key]) =>
            Boolean(vehicle.documents?.[key])
          ).length;

          return (
          <article className="mr-adm-panel mra-vehicle-card" key={vehicle.id}>
            <img
              className="mra-vehicle-image"
              src={resolveVehicleImageSrc(vehicle.photos?.[0]?.dataUrl || vehicle.image)}
              alt={vehicle.name}
              onError={handleVehicleImageError}
            />
            <div className="mra-panel-heading">
              <div>
                <h2 className="mr-adm-panel-title">{vehicle.name}</h2>
                <p className="mr-adm-table-sub">
                  {vehicle.registrationNumber || "Unregistered"} · {vehicle.category} · {vehicle.fuelType} · {vehicle.hubName}
                </p>
              </div>
              <span className={`mr-adm-pill ${vehicle.retired ? "is-slate" : vehicle.maintenance ? "is-amber" : "is-green"}`}>
                {vehicle.retired ? "Retired" : vehicle.maintenance ? "Maintenance" : vehicle.available ? "Available" : "Booked"}
              </span>
            </div>

            <div className="mra-vcard-meta-row">
              <span
                className={`mra-docs-pill ${
                  uploadedDocsCount === 3
                    ? "is-complete"
                    : uploadedDocsCount > 0
                    ? "is-partial"
                    : "is-empty"
                }`}
              >
                Docs: {uploadedDocsCount}/3
              </span>
              <span className="mra-vcard-rate">
                ₹{Number(vehicle.hourlyRate || 49)}/hr · ₹{Number(vehicle.dailyRate || 499)}/day
              </span>
            </div>

            <div className="mra-vehicle-actions">
              <button
                type="button"
                className="mra-vcard-btn mra-vcard-btn--view"
                data-tooltip="View details"
                title="View details"
                aria-label={`View ${vehicle.name} details`}
                onClick={() => setViewTarget(vehicle)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>

              <button
                type="button"
                className="mra-vcard-btn mra-vcard-btn--edit"
                data-tooltip="Edit vehicle"
                title="Edit vehicle"
                aria-label={`Edit ${vehicle.name}`}
                onClick={() => openEditModal(vehicle)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                </svg>
              </button>

              <button
                type="button"
                className={`mra-vcard-btn ${vehicle.retired ? "mra-vcard-btn--restore" : "mra-vcard-btn--retire"}`}
                data-tooltip={vehicle.retired ? "Restore vehicle" : "Retire vehicle"}
                title={vehicle.retired ? "Restore vehicle" : "Retire vehicle"}
                aria-label={`${vehicle.retired ? "Restore" : "Retire"} ${vehicle.name}`}
                onClick={() => retireVehicle(vehicle)}
              >
                {vehicle.retired ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="1 4 1 10 7 10" />
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className="mra-vcard-btn mra-vcard-btn--delete"
                data-tooltip="Delete vehicle"
                title="Delete vehicle"
                aria-label={`Delete ${vehicle.name}`}
                onClick={() => setDeleteTarget(vehicle)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </div>
          </article>
          );
        })}
      </section>
      )}

      {filteredVehicles.length > 0 && (
        <section className="mr-adm-panel" style={{ paddingTop: "0.75rem", paddingBottom: "0.75rem" }}>
          <div className="mra-pricing-pagination" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
              <span className="mra-muted" style={{ fontSize: "0.78rem", whiteSpace: "nowrap" }}>
                Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredVehicles.length)} of {filteredVehicles.length} vehicles
              </span>
              <select
                className="mr-adm-filter-select mra-footer-page-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                aria-label="Vehicles per page"
                title="Vehicles per page"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <div className="mra-actions">
              <button
                type="button"
                className="mr-adm-btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#334155", whiteSpace: "nowrap" }}>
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
        </section>
      )}

      {/* Add / Edit Vehicle Modal */}
      {vehicleModalOpen && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? "Edit vehicle" : "Add vehicle"}
          onClick={closeVehicleModal}
        >
          <div
            className="mr-adm-modal"
            style={{
              maxWidth: "680px",
              width: "100%",
              maxHeight: "88vh",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>{editingId ? "Edit Vehicle" : "Add Vehicle"}</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  Configure fleet details, pricing defaults, documents, and photos.
                </div>
              </div>
              <button
                type="button"
                onClick={closeVehicleModal}
                className="mr-adm-modal-close"
                aria-label="Close vehicle modal"
              >
                ×
              </button>
            </div>

            <form
              id="vehicle-modal-form"
              onSubmit={handleSaveVehicle}
              style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}
            >
              {uploadError && <p className="mra-error" role="alert" style={{ marginBottom: "0.75rem" }}>{uploadError}</p>}
              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Vehicle name</span>
                  <input
                    required
                    value={formDraft.name}
                    onChange={(event) => setFormDraft((current) => ({ ...current, name: event.target.value }))}
                    placeholder="e.g. Honda Activa 6G"
                  />
                </label>
                <label className="mra-field">
                  <span>Brand</span>
                  <input
                    value={formDraft.brand || ""}
                    onChange={(event) => setFormDraft((current) => ({ ...current, brand: event.target.value }))}
                    placeholder="e.g. Honda"
                  />
                </label>
                <label className="mra-field">
                  <span>Registration No.</span>
                  <input
                    value={formDraft.registrationNumber || ""}
                    onChange={(event) =>
                      setFormDraft((current) => ({ ...current, registrationNumber: event.target.value }))
                    }
                    placeholder="e.g. CH01MR0201"
                  />
                </label>
                <label className="mra-field">
                  <span>Category</span>
                  <select
                    value={formDraft.category}
                    onChange={(event) => setFormDraft((current) => ({ ...current, category: event.target.value }))}
                  >
                    {VEHICLE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </label>
                <label className="mra-field">
                  <span>Hourly rate (₹)</span>
                  <input
                    type="number"
                    min={20}
                    value={formDraft.hourlyRate ?? 49}
                    onChange={(event) =>
                      setFormDraft((current) => ({ ...current, hourlyRate: Number(event.target.value) }))
                    }
                  />
                </label>
                <label className="mra-field">
                  <span>Daily rate (₹)</span>
                  <input
                    type="number"
                    min={100}
                    value={formDraft.dailyRate ?? 499}
                    onChange={(event) =>
                      setFormDraft((current) => ({ ...current, dailyRate: Number(event.target.value) }))
                    }
                  />
                </label>
                <label className="mra-field">
                  <span>Security deposit (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={formDraft.securityDeposit ?? 1000}
                    onChange={(event) =>
                      setFormDraft((current) => ({ ...current, securityDeposit: Number(event.target.value) }))
                    }
                  />
                </label>
                <label className="mra-field">
                  <span>Image URL</span>
                  <input
                    value={formDraft.imageUrl || ""}
                    onChange={(event) => setFormDraft((current) => ({ ...current, imageUrl: event.target.value }))}
                    placeholder="https://..."
                  />
                </label>
                <label className="mra-field">
                  <span>Fuel type</span>
                  <select
                    value={formDraft.fuelType}
                    onChange={(event) => setFormDraft((current) => ({ ...current, fuelType: event.target.value }))}
                  >
                    <option>Petrol</option>
                    <option>Electric</option>
                  </select>
                </label>
                <label className="mra-field">
                  <span>Transmission</span>
                  <select
                    value={formDraft.transmission}
                    onChange={(event) => setFormDraft((current) => ({ ...current, transmission: event.target.value }))}
                  >
                    <option>Automatic</option>
                    <option>Manual</option>
                  </select>
                </label>
                <label className="mra-field">
                  <span>Pickup hub</span>
                  <select
                    value={formDraft.hubId}
                    onChange={(event) => setFormDraft((current) => ({ ...current, hubId: event.target.value }))}
                  >
                    {hubs.map((hub) => (
                      <option key={hub.id} value={hub.id}>{hub.name}</option>
                    ))}
                  </select>
                </label>
                {editingId && (
                  <label className="mra-field">
                    <span>Fuel policy</span>
                    <input
                      value={formDraft.fuelPolicy || ""}
                      onChange={(event) =>
                        setFormDraft((current) => ({ ...current, fuelPolicy: event.target.value }))
                      }
                      placeholder="Return with same fuel/charge level"
                    />
                  </label>
                )}
              </div>
              <div style={{ marginTop: "0.75rem" }}>
                <AssetFields
                  value={formDraft}
                  idPrefix={editingId ? `edit-${editingId}` : "new-vehicle"}
                  onChange={updateAsset}
                />
              </div>
            </form>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={closeVehicleModal}>
                Cancel
              </button>
              <button type="submit" form="vehicle-modal-form" className="mr-adm-btn-primary" disabled={isSaving}>
                {isSaving ? "Saving..." : editingId ? "Save Changes" : "Add Vehicle"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Vehicle Confirmation Modal */}
      {deleteTarget && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Delete ${deleteTarget.name}`}
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="mr-adm-modal"
            style={{
              maxWidth: "460px",
              width: "100%",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Delete Vehicle</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  {deleteTarget.name} {deleteTarget.registrationNumber ? `· ${deleteTarget.registrationNumber}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="mr-adm-modal-close"
                aria-label="Close delete confirmation"
              >
                ×
              </button>
            </div>

            <p className="mr-adm-table-sub" style={{ margin: "0.85rem 0" }}>
              Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> from MongoDB? If this vehicle has existing bookings, use Retire instead.
            </p>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="mra-btn-danger" disabled={isSaving} onClick={confirmDeleteVehicle}>
                {isSaving ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Vehicle Details & Documents Modal */}
      {viewTarget && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${viewTarget.name}`}
          onClick={() => setViewTarget(null)}
        >
          <div
            className="mr-adm-modal"
            style={{
              maxWidth: "600px",
              width: "100%",
              maxHeight: "88vh",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>{viewTarget.name}</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  {viewTarget.registrationNumber || "Unregistered"} · {viewTarget.category} · {viewTarget.fuelType} · {viewTarget.hubName}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span className={`mr-adm-pill ${viewTarget.retired ? "is-slate" : viewTarget.maintenance ? "is-amber" : "is-green"}`}>
                  {viewTarget.retired ? "Retired" : viewTarget.maintenance ? "Maintenance" : viewTarget.available ? "Available" : "Booked"}
                </span>
                <button
                  type="button"
                  onClick={() => setViewTarget(null)}
                  className="mr-adm-modal-close"
                  aria-label="Close vehicle details"
                >
                  ×
                </button>
              </div>
            </div>

            <div style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.85rem 0", display: "flex", flexDirection: "column", gap: "0.95rem" }}>
              <div className="mr-adm-modal-grid">
                <div className="mr-adm-modal-field">
                  <span>Brand &amp; Transmission</span>
                  <strong>{viewTarget.brand || "MotoRide"} · {viewTarget.transmission || "Automatic"}</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Hourly / Daily Rate</span>
                  <strong>₹{Number(viewTarget.hourlyRate || 49)}/hr · ₹{Number(viewTarget.dailyRate || 499)}/day</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Security Deposit</span>
                  <strong>₹{Number(viewTarget.securityDeposit || 1000)}</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Fuel Policy</span>
                  <strong>{viewTarget.fuelPolicy || "Same-to-same"}</strong>
                </div>
              </div>

              <div>
                <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.85rem", fontWeight: 700, color: "#0f172a" }}>
                  Compliance Documents
                </h4>
                <div className="mra-doc-list">
                  {DOCUMENT_TYPES.map(([key, label]) => {
                    const doc = viewTarget.documents?.[key];
                    return (
                      <div className="mra-doc-row" key={key}>
                        <span className="mra-doc-label">
                          {doc ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="12" cy="12" r="9" />
                              <line x1="9" y1="12" x2="15" y2="12" />
                            </svg>
                          )}
                          <span>{label}</span>
                        </span>
                        {doc ? (
                          <a href={doc.dataUrl} target="_blank" rel="noreferrer">
                            {doc.name}
                          </a>
                        ) : (
                          <span className="mra-muted">Not uploaded</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {viewTarget.photos?.length > 0 && (
                <div>
                  <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.85rem", fontWeight: 700, color: "#0f172a" }}>
                    Attached Photos ({viewTarget.photos.length})
                  </h4>
                  <div className="mra-photo-strip">
                    {viewTarget.photos.map((photo, index) => (
                      <img
                        src={resolveVehicleImageSrc(photo.dataUrl)}
                        alt={`${viewTarget.name} photo ${index + 1}`}
                        key={`${photo.name}-${index}`}
                        onError={handleVehicleImageError}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={() => setViewTarget(null)}>
                Close
              </button>
              <button
                type="button"
                className="mr-adm-btn-primary"
                onClick={() => {
                  const target = viewTarget;
                  setViewTarget(null);
                  openEditModal(target);
                }}
              >
                Edit Vehicle &amp; Docs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
