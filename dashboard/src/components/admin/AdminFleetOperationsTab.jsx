import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const PAGE_SIZES = [10, 25, 50];
const AVAILABILITY_STATUSES = [
  ["All", "All Statuses"],
  ["Available", "Available"],
  ["Booked", "Booked"],
  ["Maintenance", "Maintenance"],
];
const INSPECTION_FILTERS = ["All", "Handover", "Return", "Not inspected"];

function shortBookingId(id) {
  const str = String(id || "");
  if (str.length <= 12) return str;
  return `${str.slice(0, 6)}…${str.slice(-4)}`;
}

function InspectionCard({ ride, type, inspection, onSave }) {
  const [condition, setCondition] = useState(inspection?.condition || "Passed");
  const [notes, setNotes] = useState(inspection?.notes || "");
  const [savedFlag, setSavedFlag] = useState(false);
  const [saveError, setSaveError] = useState("");
  const isHandover = type === "handover";
  const photos = isHandover ? ride.preRidePhotos || [] : ride.postRidePhotos || [];

  const handleSaveClick = async () => {
    setSaveError("");
    const res = await onSave({ condition, notes, completedAt: new Date().toISOString() });
    if (res && res.ok === false) {
      setSaveError(res.error || "Failed to save inspection.");
      return;
    }
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div className="mra-inspection-card">
      <div className="mra-inspection-card-head">
        <div style={{ minWidth: 0 }}>
          <h3 title={ride.id}>
            {isHandover ? "Handover" : "Return"} ·{" "}
            <span className="mra-inspection-short-id">{shortBookingId(ride.id)}</span>
          </h3>
          <p className="mra-muted" style={{ marginTop: "0.2rem" }}>
            {ride.vehicle?.name || "Vehicle"} · {ride.status}
          </p>
        </div>
        <span
          className={`mr-adm-pill mra-inspection-pill ${
            inspection?.condition === "Needs attention"
              ? "is-amber"
              : inspection
              ? "is-green"
              : "is-slate"
          }`}
        >
          {inspection ? inspection.condition : "Not inspected"}
        </span>
      </div>

      <label className="mra-field">
        <span>Condition</span>
        <select value={condition} onChange={(event) => setCondition(event.target.value)}>
          <option>Passed</option>
          <option>Needs attention</option>
        </select>
      </label>

      <label className="mra-field">
        <span>Inspection notes</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
          placeholder="Record visible damage or handover notes"
        />
      </label>

      {photos.length > 0 && (
        <div className="mra-photo-strip">
          {photos.map((photo) => (
            <img src={photo.dataUrl} alt={photo.name} key={photo.id} />
          ))}
        </div>
      )}

      {saveError && (
        <p className="mra-error" role="alert" style={{ margin: "0 0 0.5rem" }}>
          {saveError}
        </p>
      )}

      <button
        type="button"
        className="mr-adm-btn-primary"
        style={{ width: "100%", marginTop: "auto" }}
        onClick={handleSaveClick}
      >
        {savedFlag
          ? "Saved"
          : `Save ${isHandover ? "handover" : "return"} inspection`}
      </button>
    </div>
  );
}

export default function AdminFleetOperationsTab() {
  const { staffUser } = useAuth();
  const { vehicles, rides, setVehicleStatus, updateVehicle, updateRideFleetInspection } =
    useBooking();
  const [subTab, setSubTab] = useState("availability");
  const [maintenanceNotes, setMaintenanceNotes] = useState({});
  const [noteFeedback, setNoteFeedback] = useState("");
  const [noteError, setNoteError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [inspectionFilter, setInspectionFilter] = useState("All");
  const actorRole = staffUser?.role || "admin";

  const activeVehicles = useMemo(
    () => vehicles.filter((vehicle) => !vehicle.retired),
    [vehicles]
  );

  const statusFor = (vehicle) =>
    vehicle.maintenance ? "Maintenance" : vehicle.available ? "Available" : "Booked";

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeVehicles.filter((vehicle) => {
      const currentStatus = statusFor(vehicle);
      const matchesStatus = statusFilter === "All" || currentStatus === statusFilter;
      const matchesQuery =
        !q ||
        vehicle.name?.toLowerCase().includes(q) ||
        vehicle.registrationNumber?.toLowerCase().includes(q) ||
        vehicle.id?.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [activeVehicles, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredVehicles.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedVehicles = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredVehicles.slice(start, start + pageSize);
  }, [filteredVehicles, safePage, pageSize]);

  const startIndex = filteredVehicles.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredVehicles.length);

  const inspectionItems = useMemo(() => {
    const list = [];
    rides
      .filter((ride) => ride.status !== "Cancelled")
      .forEach((ride) => {
        list.push({
          key: `${ride.id}-handover`,
          ride,
          type: "handover",
          inspection: ride.handoverInspection,
        });
        list.push({
          key: `${ride.id}-return`,
          ride,
          type: "return",
          inspection: ride.returnInspection,
        });
      });
    return list;
  }, [rides]);

  const notInspectedCount = useMemo(
    () => inspectionItems.filter((item) => !item.inspection).length,
    [inspectionItems]
  );

  const filteredInspections = useMemo(() => {
    return inspectionItems.filter((item) => {
      if (inspectionFilter === "Handover") return item.type === "handover";
      if (inspectionFilter === "Return") return item.type === "return";
      if (inspectionFilter === "Not inspected") return !item.inspection;
      return true;
    });
  }, [inspectionItems, inspectionFilter]);

  const handleSaveNote = async (vehicle) => {
    setNoteError("");
    setNoteFeedback("");
    const noteText = maintenanceNotes[vehicle.id] ?? vehicle.maintenanceNotes ?? "";
    const res = await updateVehicle(vehicle.id, { maintenanceNotes: noteText }, actorRole);
    if (!res?.ok) {
      setNoteError(res?.error || `Failed to save maintenance note for ${vehicle.name}.`);
      return;
    }
    setNoteFeedback(`Maintenance note saved for ${vehicle.name}.`);
    window.setTimeout(() => setNoteFeedback(""), 2200);
  };

  return (
    <div className="mra-stack">
      <div className="mra-report-tabs" role="tablist" aria-label="Fleet management sections">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "availability"}
          className={subTab === "availability" ? "is-active" : ""}
          onClick={() => setSubTab("availability")}
        >
          Availability &amp; Maintenance ({activeVehicles.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "inspections"}
          className={subTab === "inspections" ? "is-active" : ""}
          onClick={() => setSubTab("inspections")}
        >
          Handover / Return Inspections ({notInspectedCount} pending)
        </button>
      </div>

      {subTab === "availability" && (
        <section className="mr-adm-panel">
          <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
            <div>
              <h2 className="mr-adm-panel-title">
                Fleet availability &amp; maintenance ({filteredVehicles.length})
              </h2>
              <p className="mr-adm-table-sub">
                Set readiness status and save maintenance notes for active vehicles.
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
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search vehicle, reg no, ID..."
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
                aria-label="Filter vehicles by availability"
              >
                {AVAILABILITY_STATUSES.map(([val, label]) => (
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
            </div>
          </div>

          {noteError && (
            <p className="mra-error" role="alert" style={{ marginBottom: "0.85rem" }}>
              {noteError}
            </p>
          )}
          {noteFeedback && (
            <p className="mra-success" role="status" style={{ marginBottom: "0.85rem" }}>
              {noteFeedback}
            </p>
          )}

          <div className="mr-adm-table-wrap mr-adm-table-wrap--fleet">
            <table className="mr-adm-table mr-adm-table--fleet">
              <thead>
                <tr>
                  <th>VEHICLE</th>
                  <th style={{ textAlign: "center" }}>AVAILABILITY</th>
                  <th>MAINTENANCE NOTE</th>
                  <th style={{ textAlign: "center" }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {paginatedVehicles.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="mr-adm-empty-row">
                      No active vehicles match your current filter.
                    </td>
                  </tr>
                ) : (
                  paginatedVehicles.map((vehicle) => (
                    <tr key={vehicle.id}>
                      <td>
                        <div className="mra-booking-vehicle">{vehicle.name}</div>
                        <div className="mra-pricing-id" title={vehicle.id}>
                          {vehicle.registrationNumber || vehicle.id}
                        </div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <select
                          aria-label={`Availability for ${vehicle.name}`}
                          className="mr-adm-filter-select mra-fleet-status-select"
                          value={statusFor(vehicle)}
                          onChange={(event) =>
                            setVehicleStatus(vehicle.id, event.target.value, actorRole)
                          }
                        >
                          <option>Available</option>
                          <option>Booked</option>
                          <option>Maintenance</option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          className="mra-fleet-note-input"
                          aria-label={`Maintenance note for ${vehicle.name}`}
                          value={maintenanceNotes[vehicle.id] ?? vehicle.maintenanceNotes ?? ""}
                          onChange={(event) =>
                            setMaintenanceNotes((current) => ({
                              ...current,
                              [vehicle.id]: event.target.value,
                            }))
                          }
                          placeholder="Service or repair details"
                        />
                      </td>
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                          <button
                            type="button"
                            className="mr-adm-icon-btn mr-adm-icon-btn--view"
                            data-tooltip="Save note"
                            title="Save note"
                            aria-label={`Save maintenance note for ${vehicle.name}`}
                            onClick={() => handleSaveNote(vehicle)}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                              <polyline points="17 21 17 13 7 13 7 21" />
                              <polyline points="7 3 7 8 15 8" />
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
        </section>
      )}

      {subTab === "inspections" && (
        <section className="mr-adm-panel">
          <div className="mr-adm-table-head" style={{ flexWrap: "wrap", gap: "12px" }}>
            <div>
              <h2 className="mr-adm-panel-title">
                Handover &amp; return inspections ({filteredInspections.length})
              </h2>
              <p className="mr-adm-table-sub">
                Record vehicle condition at pickup and return; booking photos are shown when available.
              </p>
            </div>
          </div>

          <div className="mra-report-tabs" role="tablist" aria-label="Inspection filter">
            {INSPECTION_FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={inspectionFilter === item}
                className={inspectionFilter === item ? "is-active" : ""}
                onClick={() => setInspectionFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>

          {filteredInspections.length === 0 ? (
            <p className="mra-muted">No inspections match this filter.</p>
          ) : (
            <div className="mra-inspection-grid">
              {filteredInspections.map(({ key, ride, type, inspection }) => (
                <InspectionCard
                  key={key}
                  ride={ride}
                  type={type}
                  inspection={inspection}
                  onSave={(details) => updateRideFleetInspection(ride.id, type, details, actorRole)}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
