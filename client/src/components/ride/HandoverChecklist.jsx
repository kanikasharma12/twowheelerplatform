/**
 * Pre-ride handover and post-ride return inspection checklist
 * covering safety gear, condition photo upload (RID-02, RID-05),
 * and return hub selection/confirmation.
 */
import { useState } from "react";
import { useBooking } from "../../context/BookingContext";

const PICKUP_ITEMS = [
  "Helmet strap and visor in good condition",
  "Front and rear brakes & horn tested",
  "Tyre tread and mirror alignment checked",
  "Fuel / battery level noted at hub",
];

const RETURN_ITEMS = [
  "Helmet returned in clean condition",
  "Body panels, mirrors, and lights inspected",
  "Fuel / battery level verified at return hub",
  "Keys / smart lock secured with hub staff",
];

function createDemoSnapshotDataUrl(label) {
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="160" viewBox="0 0 280 160"><rect width="280" height="160" fill="#f0fdf4"/><rect x="12" y="12" width="256" height="136" rx="8" fill="none" stroke="#16a34a" stroke-width="2"/><text x="140" y="72" fill="#0f172a" font-family="Arial, sans-serif" font-size="14" font-weight="700" text-anchor="middle">${label}</text><text x="140" y="96" fill="#15803d" font-family="Arial, sans-serif" font-size="11" text-anchor="middle">Captured at ${time}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export default function HandoverChecklist({ rideId, mode = "Pickup" }) {
  const {
    rides,
    hubs,
    addRidePhoto,
    removeRidePhoto,
    updateRideReturnHub,
  } = useBooking();

  const [checkedMap, setCheckedMap] = useState({});
  const ride = rides.find((r) => r.id === rideId);
  const items = mode === "Return" ? RETURN_ITEMS : PICKUP_ITEMS;
  const phase = mode === "Return" ? "post" : "pre";
  const photos =
    phase === "post" ? ride?.postRidePhotos || [] : ride?.preRidePhotos || [];

  const toggleItem = (idx) => {
    setCheckedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        addRidePhoto(rideId, phase, {
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          dataUrl: String(reader.result || ""),
          uploadedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        });
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleDemoCapture = () => {
    addRidePhoto(rideId, phase, {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: `${phase}-ride-inspection-${photos.length + 1}.svg`,
      dataUrl: createDemoSnapshotDataUrl(
        mode === "Return" ? "Post-Ride Return Photo" : "Pre-Ride Handover Photo"
      ),
      uploadedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
  };

  const completedCount = Object.values(checkedMap).filter(Boolean).length;

  return (
    <div
      style={{
        marginTop: "0.9rem",
        padding: "1rem",
        borderRadius: "8px",
        backgroundColor: "#f8fafc",
        border: "1px solid #e2e8f0",
        display: "flex",
        flexDirection: "column",
        gap: "0.85rem",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
          {mode} Inspection Checklist ({rideId})
        </strong>
        <span style={{ fontSize: "0.8rem", color: "#16A34A", fontWeight: "600" }}>
          {completedCount}/{items.length} checked • {photos.length} photo(s) uploaded
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
        {items.map((label, idx) => (
          <label
            key={label}
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", color: "#334155" }}
          >
            <input
              type="checkbox"
              checked={Boolean(checkedMap[idx])}
              onChange={() => toggleItem(idx)}
            />
            {label}
          </label>
        ))}
      </div>

      {mode === "Return" && ride && (
        <div
          style={{
            padding: "0.75rem",
            borderRadius: "8px",
            backgroundColor: "#ffffff",
            border: "1px solid #cbd5e1",
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "0.84rem", color: "#0f172a", fontWeight: "600" }}>
            Confirm Return Pickup Hub (RID-05)
            <select
              value={ride.returnHubId || ride.hubId}
              onChange={(e) => updateRideReturnHub(rideId, e.target.value)}
              style={{
                padding: "0.45rem 0.6rem",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                fontWeight: "500",
                fontSize: "0.85rem",
              }}
            >
              {hubs.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {hub.name} ({hub.area})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Condition Photo Uploader (RID-02, RID-05) */}
      <div
        style={{
          padding: "0.8rem",
          borderRadius: "8px",
          backgroundColor: "#ffffff",
          border: `1px solid ${photos.length >= 1 ? "#bbf7d0" : "#fde68a"}`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.55rem" }}>
          <div>
            <strong style={{ fontSize: "0.85rem", color: "#0f172a" }}>
              {mode === "Return" ? "Post-Ride Condition Photos (Required)" : "Pre-Ride Condition Photos (Required)"}
            </strong>
            <div style={{ fontSize: "0.78rem", color: photos.length >= 1 ? "#15803d" : "#b45309" }}>
              {photos.length >= 1
                ? `${photos.length} condition photo(s) attached — verified.`
                : `Upload at least 1 photo to ${mode === "Return" ? "complete return" : "unlock & start ride"}.`}
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoCapture}
            style={{
              padding: "0.38rem 0.7rem",
              borderRadius: "6px",
              border: "1px solid #16A34A",
              backgroundColor: "#f0fdf4",
              color: "#15803d",
              fontWeight: "600",
              fontSize: "0.78rem",
              cursor: "pointer",
            }}
          >
            + Capture Hub Photo
          </button>
        </div>

        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileUpload}
          style={{ fontSize: "0.82rem", color: "#334155" }}
        />

        {photos.length > 0 && (
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.65rem" }}>
            {photos.map((photo) => (
              <div
                key={photo.id}
                style={{
                  position: "relative",
                  width: "110px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  overflow: "hidden",
                  backgroundColor: "#f8fafc",
                }}
              >
                <img
                  src={photo.dataUrl}
                  alt={photo.name}
                  style={{ width: "100%", height: "68px", objectFit: "cover", display: "block" }}
                />
                <div
                  style={{
                    padding: "0.2rem 0.35rem",
                    fontSize: "0.68rem",
                    color: "#475569",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {photo.name}
                </div>
                <button
                  type="button"
                  title="Remove photo"
                  onClick={() => removeRidePhoto(rideId, phase, photo.id)}
                  style={{
                    position: "absolute",
                    top: "3px",
                    right: "3px",
                    width: "18px",
                    height: "18px",
                    borderRadius: "50%",
                    border: "none",
                    backgroundColor: "rgba(15, 23, 42, 0.75)",
                    color: "#ffffff",
                    fontSize: "0.7rem",
                    lineHeight: 1,
                    cursor: "pointer",
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
