import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const DOCUMENT_TYPES = [
  ["rc", "RC document"],
  ["insurance", "Insurance document"],
  ["puc", "PUC document"],
];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const EMPTY_VEHICLE = {
  name: "",
  category: "Scooter",
  fuelType: "Petrol",
  transmission: "Automatic",
  hubId: "",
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
  const { hubs, vehicles, addVehicle, updateVehicle, setVehicleStatus } = useBooking();
  const actorRole = staffUser?.role || "admin";
  const [newVehicle, setNewVehicle] = useState({
    ...EMPTY_VEHICLE,
    hubId: hubs[0]?.id || "HUB-01",
  });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [uploadError, setUploadError] = useState("");

  const updateAsset = async (target, key, fileOrFiles) => {
    setUploadError("");
    try {
      if (key === "photos") {
        const photos = await Promise.all(fileOrFiles.map(readFile));
        target((current) => ({ ...current, photos: [...(current.photos || []), ...photos] }));
        return;
      }
      if (!fileOrFiles) return;
      const document = await readFile(fileOrFiles);
      target((current) => ({
        ...current,
        documents: { ...(current.documents || {}), [key]: document },
      }));
    } catch (error) {
      setUploadError(error.message);
    }
  };

  const handleAddVehicle = (event) => {
    event.preventDefault();
    if (!newVehicle.name.trim()) return;
    addVehicle(newVehicle, actorRole);
    setNewVehicle({ ...EMPTY_VEHICLE, hubId: hubs[0]?.id || "HUB-01" });
  };

  const beginEdit = (vehicle) => {
    setEditingId(vehicle.id);
    setEditDraft({
      name: vehicle.name,
      category: vehicle.category,
      fuelType: vehicle.fuelType,
      transmission: vehicle.transmission || "Automatic",
      hubId: vehicle.hubId,
      fuelPolicy: vehicle.fuelPolicy || "",
      documents: vehicle.documents || {},
      photos: vehicle.photos || [],
    });
  };

  const saveEdit = (vehicleId) => {
    updateVehicle(vehicleId, editDraft, actorRole);
    setEditingId(null);
    setEditDraft(null);
  };

  const retireVehicle = (vehicle) => {
    if (vehicle.retired) {
      setVehicleStatus(vehicle.id, "Available", actorRole);
      return;
    }
    if (window.confirm(`Retire ${vehicle.name} from the fleet?`)) {
      setVehicleStatus(vehicle.id, "Retired", actorRole);
    }
  };

  const renderFormFields = (form, setForm, prefix) => (
    <>
      <div className="mra-form-grid">
        <label className="mra-field">
          <span>Vehicle name</span>
          <input
            required
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            placeholder="e.g. Honda Activa 6G"
          />
        </label>
        <label className="mra-field">
          <span>Category</span>
          <input
            value={form.category}
            onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
          />
        </label>
        <label className="mra-field">
          <span>Fuel type</span>
          <select
            value={form.fuelType}
            onChange={(event) => setForm((current) => ({ ...current, fuelType: event.target.value }))}
          >
            <option>Petrol</option>
            <option>Electric</option>
          </select>
        </label>
        <label className="mra-field">
          <span>Transmission</span>
          <select
            value={form.transmission}
            onChange={(event) => setForm((current) => ({ ...current, transmission: event.target.value }))}
          >
            <option>Automatic</option>
            <option>Manual</option>
          </select>
        </label>
        <label className="mra-field">
          <span>Pickup hub</span>
          <select
            value={form.hubId}
            onChange={(event) => setForm((current) => ({ ...current, hubId: event.target.value }))}
          >
            {hubs.map((hub) => <option key={hub.id} value={hub.id}>{hub.name}</option>)}
          </select>
        </label>
      </div>
      <AssetFields
        value={form}
        idPrefix={prefix}
        onChange={(key, files) => updateAsset(setForm, key, files)}
      />
    </>
  );

  return (
    <div className="mra-stack">
      <section className="mr-adm-panel">
        <div className="mra-panel-heading">
          <div>
            <h2 className="mr-adm-panel-title">Add a vehicle</h2>
            <p className="mr-adm-table-sub">Add fleet details and attach registration, insurance, PUC, and vehicle photos.</p>
          </div>
        </div>
        <form className="mra-form" onSubmit={handleAddVehicle}>
          {renderFormFields(newVehicle, setNewVehicle, "new-vehicle")}
          {uploadError && <p className="mra-error" role="alert">{uploadError}</p>}
          <button type="submit" className="mr-adm-btn-primary">Add vehicle</button>
        </form>
      </section>

      <section className="mra-vehicle-grid" aria-label="Vehicle inventory">
        {vehicles.map((vehicle) => (
          <article className="mr-adm-panel mra-vehicle-card" key={vehicle.id}>
            {vehicle.photos?.[0]?.dataUrl || vehicle.image ? (
              <img
                className="mra-vehicle-image"
                src={vehicle.photos?.[0]?.dataUrl || vehicle.image}
                alt={vehicle.name}
              />
            ) : null}
            {editingId === vehicle.id && editDraft ? (
              <div className="mra-form">
                {renderFormFields(editDraft, setEditDraft, `edit-${vehicle.id}`)}
                <label className="mra-field">
                  <span>Fuel policy</span>
                  <textarea
                    value={editDraft.fuelPolicy}
                    onChange={(event) => setEditDraft((current) => ({ ...current, fuelPolicy: event.target.value }))}
                    rows={2}
                  />
                </label>
                <div className="mra-actions">
                  <button type="button" className="mr-adm-btn-primary" onClick={() => saveEdit(vehicle.id)}>Save changes</button>
                  <button type="button" className="mr-adm-btn-secondary" onClick={() => { setEditingId(null); setEditDraft(null); }}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div className="mra-panel-heading">
                  <div>
                    <h2 className="mr-adm-panel-title">{vehicle.name}</h2>
                    <p className="mr-adm-table-sub">{vehicle.id} · {vehicle.category} · {vehicle.fuelType} · {vehicle.hubName}</p>
                  </div>
                  <span className={`mr-adm-pill ${vehicle.retired ? "is-slate" : vehicle.maintenance ? "is-amber" : "is-green"}`}>
                    {vehicle.retired ? "Retired" : vehicle.maintenance ? "Maintenance" : vehicle.available ? "Available" : "Booked"}
                  </span>
                </div>
                <div className="mra-doc-list">
                  {DOCUMENT_TYPES.map(([key, label]) => (
                    <div className="mra-doc-row" key={key}>
                      <span>{label}</span>
                      {vehicle.documents?.[key] ? (
                        <a href={vehicle.documents[key].dataUrl} target="_blank" rel="noreferrer">
                          {vehicle.documents[key].name}
                        </a>
                      ) : <span className="mra-muted">Not uploaded</span>}
                    </div>
                  ))}
                </div>
                {vehicle.photos?.length > 0 && (
                  <div className="mra-photo-strip">
                    {vehicle.photos.map((photo, index) => (
                      <img src={photo.dataUrl} alt={`${vehicle.name} photo ${index + 1}`} key={`${photo.name}-${index}`} />
                    ))}
                  </div>
                )}
                <div className="mra-actions">
                  <button type="button" className="mr-adm-btn-secondary" onClick={() => beginEdit(vehicle)}>Edit vehicle</button>
                  <button type="button" className={vehicle.retired ? "mr-adm-btn-secondary" : "mra-btn-danger"} onClick={() => retireVehicle(vehicle)}>
                    {vehicle.retired ? "Restore vehicle" : "Retire vehicle"}
                  </button>
                </div>
              </>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
