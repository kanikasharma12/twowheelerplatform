import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

function InspectionCard({ ride, type, inspection, onSave }) {
  const [condition, setCondition] = useState(inspection?.condition || "Passed");
  const [notes, setNotes] = useState(inspection?.notes || "");
  const isHandover = type === "handover";
  const photos = isHandover ? ride.preRidePhotos || [] : ride.postRidePhotos || [];

  return (
    <div className="mra-inspection-card">
      <div className="mra-panel-heading">
        <div>
          <h3>{isHandover ? "Handover" : "Return"} · {ride.id}</h3>
          <p className="mra-muted">{ride.vehicle.name} · {ride.status}</p>
        </div>
        <span className={`mr-adm-pill ${inspection?.condition === "Needs attention" ? "is-amber" : inspection ? "is-green" : "is-slate"}`}>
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
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} placeholder="Record visible damage or handover notes" />
      </label>
      {photos.length > 0 && (
        <div className="mra-photo-strip">
          {photos.map((photo) => <img src={photo.dataUrl} alt={photo.name} key={photo.id} />)}
        </div>
      )}
      <button
        type="button"
        className="mr-adm-btn-primary"
        style={{ width: "100%", marginTop: "auto" }}
        onClick={() => onSave({ condition, notes, completedAt: new Date().toISOString() })}
      >
        Save {isHandover ? "handover" : "return"} inspection
      </button>
    </div>
  );
}

export default function AdminFleetOperationsTab() {
  const { staffUser } = useAuth();
  const { vehicles, rides, setVehicleStatus, updateVehicle, updateRideFleetInspection } = useBooking();
  const [maintenanceNotes, setMaintenanceNotes] = useState({});
  const actorRole = staffUser?.role || "admin";
  const activeVehicles = vehicles.filter((vehicle) => !vehicle.retired);
  const inspectionRides = rides.filter((ride) => !["Cancelled"].includes(ride.status));

  const statusFor = (vehicle) => (
    vehicle.maintenance ? "Maintenance" : vehicle.available ? "Available" : "Booked"
  );

  return (
    <div className="mra-stack">
      <section className="mr-adm-panel">
        <div className="mra-panel-heading">
          <div>
            <h2 className="mr-adm-panel-title">Fleet availability & maintenance</h2>
            <p className="mr-adm-table-sub">Set readiness status and keep a maintenance note for each active vehicle.</p>
          </div>
        </div>
        <div className="mra-fleet-list">
          {activeVehicles.map((vehicle) => (
            <div className="mra-fleet-row" key={vehicle.id}>
              <div>
                <strong>{vehicle.name}</strong>
                <span className="mra-muted">{vehicle.id} · {vehicle.hubName}</span>
              </div>
              <label className="mra-field mra-status-field">
                <span>Availability</span>
                <select
                  value={statusFor(vehicle)}
                  onChange={(event) => setVehicleStatus(vehicle.id, event.target.value, actorRole)}
                >
                  <option>Available</option>
                  <option>Booked</option>
                  <option>Maintenance</option>
                </select>
              </label>
              <label className="mra-field mra-maintenance-field">
                <span>Maintenance note</span>
                <input
                  value={maintenanceNotes[vehicle.id] ?? vehicle.maintenanceNotes ?? ""}
                  onChange={(event) => setMaintenanceNotes((current) => ({ ...current, [vehicle.id]: event.target.value }))}
                  placeholder="Service or repair details"
                />
              </label>
              <button
                type="button"
                className="mr-adm-btn-secondary"
                onClick={() => updateVehicle(vehicle.id, { maintenanceNotes: maintenanceNotes[vehicle.id] ?? vehicle.maintenanceNotes ?? "" }, actorRole)}
              >
                Save note
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mr-adm-panel">
        <div className="mra-panel-heading">
          <div>
            <h2 className="mr-adm-panel-title">Handover & return inspections</h2>
            <p className="mr-adm-table-sub">Record vehicle condition at pickup and return; booking photos are shown when available.</p>
          </div>
        </div>
        {inspectionRides.length === 0 ? (
          <p className="mra-muted">No bookings are available for inspection.</p>
        ) : (
          <div className="mra-inspection-grid">
            {inspectionRides.map((ride) => (
              <div className="mra-inspection-booking" key={ride.id}>
                <h3>{ride.id} · {ride.vehicle.name}</h3>
                <div className="mra-inspection-grid">
                  <InspectionCard
                    ride={ride}
                    type="handover"
                    inspection={ride.handoverInspection}
                    onSave={(details) => updateRideFleetInspection(ride.id, "handover", details, actorRole)}
                  />
                  <InspectionCard
                    ride={ride}
                    type="return"
                    inspection={ride.returnInspection}
                    onSave={(details) => updateRideFleetInspection(ride.id, "return", details, actorRole)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
