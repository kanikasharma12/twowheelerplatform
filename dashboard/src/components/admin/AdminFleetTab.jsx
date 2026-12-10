/**
 * Admin & Fleet Manager tab for adding, editing, and retiring vehicles,
 * toggling Available/Booked/Maintenance status, and inspecting pre-ride & post-ride photos.
 */
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

export default function AdminFleetTab() {
  const { user } = useAuth();
  const {
    hubs,
    vehicles,
    rides,
    addVehicle,
    updateVehicle,
    setVehicleStatus,
  } = useBooking();

  const [newForm, setNewForm] = useState({
    name: "",
    category: "Scooter",
    fuelType: "Petrol",
    transmission: "Automatic",
    hubId: hubs[0]?.id || "HUB-01",
    hourlyRate: 49,
    securityDeposit: 1000,
  });

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const handleAddVehicle = (e) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    addVehicle(newForm, user.role);
    setNewForm((p) => ({ ...p, name: "" }));
  };

  const startEdit = (veh) => {
    setEditingId(veh.id);
    setEditDraft({
      name: veh.name,
      category: veh.category,
      fuelType: veh.fuelType,
      hubId: veh.hubId,
      fuelPolicy: veh.fuelPolicy || "",
    });
  };

  const saveEdit = (vehId) => {
    updateVehicle(vehId, editDraft, user.role);
    setEditingId(null);
  };

  const getStatusLabel = (veh) => {
    if (veh.retired) return "Retired";
    if (veh.maintenance) return "Maintenance";
    if (!veh.available) return "Booked";
    return "Available";
  };

  const ridesWithPhotos = rides.filter(
    (r) => (r.preRidePhotos?.length || 0) > 0 || (r.postRidePhotos?.length || 0) > 0
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Add New Vehicle Form */}
      <form
        onSubmit={handleAddVehicle}
        style={{
          padding: "1.1rem",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
          display: "flex",
          flexDirection: "column",
          gap: "0.75rem",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "1.02rem", color: "#0f172a" }}>
          Add New Fleet Vehicle
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "0.6rem", alignItems: "end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Vehicle Name *
            <input
              type="text"
              value={newForm.name}
              onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Ola S1 Pro"
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Category
            <select
              value={newForm.category}
              onChange={(e) => setNewForm((p) => ({ ...p, category: e.target.value }))}
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            >
              <option value="Scooter">Scooter</option>
              <option value="Electric Two-Wheeler">Electric Two-Wheeler</option>
              <option value="Commuter Bike">Commuter Bike</option>
              <option value="Cruiser Bike">Cruiser Bike</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Fuel Type
            <select
              value={newForm.fuelType}
              onChange={(e) => setNewForm((p) => ({ ...p, fuelType: e.target.value }))}
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            >
              <option value="Petrol">Petrol</option>
              <option value="Electric">Electric</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Pickup Hub
            <select
              value={newForm.hubId}
              onChange={(e) => setNewForm((p) => ({ ...p, hubId: e.target.value }))}
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            >
              {hubs.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.78rem", color: "#334155" }}>
            Hourly Rate (Rs.)
            <input
              type="number"
              min="20"
              value={newForm.hourlyRate}
              onChange={(e) => setNewForm((p) => ({ ...p, hourlyRate: Number(e.target.value) }))}
              style={{ padding: "0.42rem 0.55rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            />
          </label>
          <button
            type="submit"
            style={{
              padding: "0.48rem 0.9rem",
              borderRadius: "6px",
              border: "none",
              backgroundColor: "#16A34A",
              color: "#ffffff",
              fontWeight: "600",
              cursor: "pointer",
              fontSize: "0.84rem",
            }}
          >
            + Add Vehicle
          </button>
        </div>
      </form>

      {/* Fleet Inventory & Status Table */}
      <div
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: "10px",
          backgroundColor: "#ffffff",
          overflowX: "auto",
        }}
      >
        <div style={{ padding: "0.9rem 1rem", borderBottom: "1px solid #e2e8f0", fontWeight: "700", color: "#0f172a" }}>
          Fleet Inventory, Status & Lifecycle ({vehicles.length})
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
          <thead>
            <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
              <th style={{ padding: "0.7rem 0.9rem" }}>Vehicle</th>
              <th style={{ padding: "0.7rem 0.9rem" }}>Hub</th>
              <th style={{ padding: "0.7rem 0.9rem" }}>Fuel / Category</th>
              <th style={{ padding: "0.7rem 0.9rem" }}>Status</th>
              <th style={{ padding: "0.7rem 0.9rem" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((veh) => {
              const status = getStatusLabel(veh);
              const isEditing = editingId === veh.id;
              return (
                <tr key={veh.id} style={{ borderBottom: "1px solid #f1f5f9", opacity: veh.retired ? 0.65 : 1 }}>
                  <td style={{ padding: "0.7rem 0.9rem" }}>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editDraft.name}
                        onChange={(e) => setEditDraft((p) => ({ ...p, name: e.target.value }))}
                        style={{ padding: "0.3rem 0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1", width: "160px" }}
                      />
                    ) : (
                      <>
                        <div style={{ fontWeight: "600", color: "#0f172a" }}>{veh.name}</div>
                        <div style={{ fontSize: "0.74rem", color: "#64748b" }}>{veh.id}</div>
                      </>
                    )}
                  </td>
                  <td style={{ padding: "0.7rem 0.9rem", color: "#475569" }}>
                    {isEditing ? (
                      <select
                        value={editDraft.hubId}
                        onChange={(e) => setEditDraft((p) => ({ ...p, hubId: e.target.value }))}
                        style={{ padding: "0.3rem 0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                      >
                        {hubs.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      veh.hubName
                    )}
                  </td>
                  <td style={{ padding: "0.7rem 0.9rem", color: "#475569" }}>
                    {isEditing ? (
                      <div style={{ display: "flex", gap: "0.35rem" }}>
                        <select
                          value={editDraft.fuelType}
                          onChange={(e) => setEditDraft((p) => ({ ...p, fuelType: e.target.value }))}
                          style={{ padding: "0.3rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                        >
                          <option value="Petrol">Petrol</option>
                          <option value="Electric">Electric</option>
                        </select>
                        <input
                          type="text"
                          value={editDraft.category}
                          onChange={(e) => setEditDraft((p) => ({ ...p, category: e.target.value }))}
                          style={{ padding: "0.3rem", borderRadius: "6px", border: "1px solid #cbd5e1", width: "110px" }}
                        />
                      </div>
                    ) : (
                      `${veh.fuelType} • ${veh.category}`
                    )}
                  </td>
                  <td style={{ padding: "0.7rem 0.9rem" }}>
                    <select
                      value={status}
                      onChange={(e) => setVehicleStatus(veh.id, e.target.value, user.role)}
                      style={{
                        padding: "0.3rem 0.5rem",
                        borderRadius: "6px",
                        border: "1px solid #cbd5e1",
                        fontWeight: "600",
                        fontSize: "0.8rem",
                        backgroundColor:
                          status === "Available"
                            ? "#dcfce7"
                            : status === "Maintenance"
                            ? "#fef3c7"
                            : status === "Retired"
                            ? "#f1f5f9"
                            : "#fee2e2",
                        color:
                          status === "Available"
                            ? "#166534"
                            : status === "Maintenance"
                            ? "#92400e"
                            : status === "Retired"
                            ? "#475569"
                            : "#991b1b",
                      }}
                    >
                      <option value="Available">Available</option>
                      <option value="Booked">Booked</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Retired">Retired</option>
                    </select>
                  </td>
                  <td style={{ padding: "0.7rem 0.9rem" }}>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => saveEdit(veh.id)}
                            style={{ padding: "0.32rem 0.65rem", borderRadius: "6px", border: "none", backgroundColor: "#16A34A", color: "#ffffff", fontSize: "0.78rem", fontWeight: "600", cursor: "pointer" }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            style={{ padding: "0.32rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "0.78rem", cursor: "pointer" }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(veh)}
                            style={{ padding: "0.32rem 0.65rem", borderRadius: "6px", border: "1px solid #cbd5e1", backgroundColor: "#ffffff", fontSize: "0.78rem", fontWeight: "600", cursor: "pointer" }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setVehicleStatus(
                                veh.id,
                                veh.retired ? "Available" : "Retired",
                                user.role
                              )
                            }
                            style={{
                              padding: "0.32rem 0.65rem",
                              borderRadius: "6px",
                              border: "1px solid #fecaca",
                              backgroundColor: veh.retired ? "#f0fdf4" : "#fff5f5",
                              color: veh.retired ? "#166534" : "#b91c1c",
                              fontSize: "0.78rem",
                              fontWeight: "600",
                              cursor: "pointer",
                            }}
                          >
                            {veh.retired ? "Restore" : "Retire"}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Handover & Return Condition Photos Inspection (Section 8 Fleet Management) */}
      <div
        style={{
          padding: "1.1rem",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
        }}
      >
        <h2 style={{ margin: "0 0 0.75rem", fontSize: "1.02rem", color: "#0f172a" }}>
          Handover & Return Photo Inspections ({ridesWithPhotos.length} bookings with photos)
        </h2>

        {ridesWithPhotos.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.84rem", color: "#64748b" }}>
            No handover or return condition photos uploaded yet.
          </p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "0.85rem" }}>
            {ridesWithPhotos.map((ride) => (
              <div
                key={ride.id}
                style={{
                  padding: "0.85rem",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  backgroundColor: "#f8fafc",
                }}
              >
                <div style={{ fontWeight: "700", fontSize: "0.88rem", color: "#0f172a" }}>
                  {ride.id} • {ride.vehicle.name} ({ride.status})
                </div>
                <div style={{ fontSize: "0.78rem", color: "#64748b", marginBottom: "0.5rem" }}>
                  Pickup: {ride.hubName} → Return: {ride.returnHubName || ride.hubName}
                </div>

                <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                  {(ride.preRidePhotos || []).map((photo) => (
                    <div key={photo.id} style={{ width: "92px" }}>
                      <img
                        src={photo.dataUrl}
                        alt={photo.name}
                        style={{ width: "100%", height: "58px", objectFit: "cover", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                      />
                      <div style={{ fontSize: "0.68rem", color: "#16A34A", fontWeight: "600" }}>
                        Pre-Ride ({photo.uploadedAt})
                      </div>
                    </div>
                  ))}
                  {(ride.postRidePhotos || []).map((photo) => (
                    <div key={photo.id} style={{ width: "92px" }}>
                      <img
                        src={photo.dataUrl}
                        alt={photo.name}
                        style={{ width: "100%", height: "58px", objectFit: "cover", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                      />
                      <div style={{ fontSize: "0.68rem", color: "#0f172a", fontWeight: "600" }}>
                        Post-Ride ({photo.uploadedAt})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
