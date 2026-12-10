/**
 * Hub discovery bar for detecting customer GPS location (DIS-01) with
 * manual area/hub search fallback, max distance slider, and hub selector.
 */
import { useBooking } from "../../context/BookingContext";

export default function HubLocationBar() {
  const {
    filteredHubs,
    selectedHubId,
    setSelectedHubId,
    selectedHub,
    areaQuery,
    setAreaQuery,
    maxDistanceKm,
    setMaxDistanceKm,
    userLocation,
    locationStatus,
    detectUserLocation,
    clearUserLocation,
  } = useBooking();

  return (
    <div
      style={{
        padding: "1rem 1.15rem",
        borderRadius: "10px",
        border: "1px solid #e2e8f0",
        backgroundColor: "#f8fafc",
        marginBottom: "1rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.85rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.65rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={detectUserLocation}
            disabled={locationStatus.loading}
            style={{
              padding: "0.48rem 0.85rem",
              borderRadius: "6px",
              border: "none",
              backgroundColor: "#16A34A",
              color: "#ffffff",
              fontWeight: "600",
              fontSize: "0.84rem",
              cursor: locationStatus.loading ? "wait" : "pointer",
            }}
          >
            {locationStatus.loading ? "Detecting Location..." : "Use Current Location"}
          </button>

          {userLocation && (
            <>
              <span
                style={{
                  fontSize: "0.78rem",
                  fontWeight: "600",
                  padding: "0.24rem 0.6rem",
                  borderRadius: "999px",
                  backgroundColor: "#dcfce7",
                  color: "#166534",
                }}
              >
                {userLocation.label}
              </span>
              <button
                type="button"
                onClick={clearUserLocation}
                style={{
                  padding: "0.28rem 0.6rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#475569",
                  fontSize: "0.78rem",
                  cursor: "pointer",
                }}
              >
                Reset GPS
              </button>
            </>
          )}
        </div>

        <div style={{ fontSize: "0.83rem", color: "#16A34A", fontWeight: "600" }}>
          Active Hub: {selectedHub.name} ({selectedHub.distanceKm} km away)
        </div>
      </div>

      {locationStatus.error && (
        <div
          style={{
            padding: "0.55rem 0.8rem",
            borderRadius: "6px",
            backgroundColor: "#fffbeb",
            border: "1px solid #fde68a",
            color: "#92400e",
            fontSize: "0.82rem",
          }}
        >
          {locationStatus.error}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "0.85rem",
          alignItems: "end",
        }}
      >
        <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.84rem", color: "#334155" }}>
          Search Area / Landmark / Hub (Fallback)
          <input
            type="text"
            value={areaQuery}
            onChange={(e) => setAreaQuery(e.target.value)}
            placeholder="e.g. Sector 17, Elante, IT Park"
            style={{
              padding: "0.5rem 0.65rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              fontSize: "0.86rem",
            }}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.84rem", color: "#334155" }}>
          Max Distance: <strong>{maxDistanceKm} km</strong>
          <input
            type="range"
            min="1"
            max="15"
            step="0.5"
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.84rem", color: "#334155" }}>
          Select Pickup Hub ({filteredHubs.length} found)
          <select
            value={selectedHubId}
            onChange={(e) => setSelectedHubId(e.target.value)}
            style={{
              padding: "0.5rem 0.65rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              fontSize: "0.86rem",
            }}
          >
            {filteredHubs.length === 0 ? (
              <option value="">No hubs within {maxDistanceKm} km</option>
            ) : (
              filteredHubs.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {hub.name} • {hub.distanceKm} km ({hub.area})
                </option>
              ))
            )}
          </select>
        </label>
      </div>
    </div>
  );
}
