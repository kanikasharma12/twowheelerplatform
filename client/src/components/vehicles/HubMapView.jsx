/**
 * Interactive Map View showing nearby pickup hubs, customer location,
 * distance/directions, and available vehicles for the selected time window (DIS-02, DIS-06).
 */
import { useNavigate } from "react-router-dom";
import { useBooking } from "../../context/BookingContext";
import { calculateBaseRental } from "../../utils/pricing";

const hasFiniteCoords = (point) =>
  point != null &&
  point.lat !== "" &&
  point.lng !== "" &&
  Number.isFinite(Number(point.lat)) &&
  Number.isFinite(Number(point.lng));

function buildDirectionsUrl(hub) {
  if (!hub) return "";
  if (hasFiniteCoords(hub)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${Number(hub.lat)},${Number(hub.lng)}`;
  }
  const fallbackQuery = String(hub.address || hub.name || hub.area || "").trim();
  if (!fallbackQuery) return "";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fallbackQuery)}`;
}

function getRelativeMapCoords(target, hubs, userLoc) {
  if (!hasFiniteCoords(target)) return null;
  const points = [...hubs, userLoc].filter(hasFiniteCoords);
  if (points.length < 2) return { x: 50, y: 50 };

  const lats = points.map((p) => Number(p.lat));
  const lngs = points.map((p) => Number(p.lng));
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const lngSpan = maxLng - minLng;
  const latSpan = maxLat - minLat;

  const normX = lngSpan > 0.0001 ? ((Number(target.lng) - minLng) / lngSpan) * 72 + 14 : 50;
  const normY = latSpan > 0.0001 ? (1 - (Number(target.lat) - minLat) / latSpan) * 68 + 18 : 50;

  return {
    x: Math.max(12, Math.min(88, Math.round(normX))),
    y: Math.max(18, Math.min(86, Math.round(normY))),
  };
}

export default function HubMapView({ vehicles = [] }) {
  const navigate = useNavigate();
  const {
    filteredHubs,
    selectedHubId,
    setSelectedHubId,
    selectedHub,
    userLocation,
    detectUserLocation,
    pickupDate,
    pickupTime,
    durationHours,
    checkVehicleAvailability,
    setSelectedVehicle,
  } = useBooking();

  const visibleHubs = filteredHubs.length > 0 ? filteredHubs : [selectedHub].filter(Boolean);
  const activeHub = visibleHubs.find((h) => h.id === selectedHubId) || visibleHubs[0] || selectedHub;
  const userPinCoords = getRelativeMapCoords(userLocation, visibleHubs, userLocation);
  const activeDirectionsUrl = buildDirectionsUrl(activeHub);

  const getHubVehicleStats = (hubId) => {
    const atHub = vehicles.filter((v) => (v.hubId || "HUB-01") === hubId);
    const availableCount = atHub.filter(
      (v) => checkVehicleAvailability(v, pickupDate, pickupTime, durationHours).available
    ).length;
    return { total: atHub.length, availableCount, list: atHub };
  };

  const activeStats = activeHub ? getHubVehicleStats(activeHub.id) : { total: 0, availableCount: 0, list: [] };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
        gap: "1rem",
        alignItems: "stretch",
      }}
    >
      {/* Interactive Hub Map Canvas */}
      <div
        style={{
          position: "relative",
          minHeight: "360px",
          borderRadius: "12px",
          border: "1px solid #cbd5e1",
          background:
            "radial-gradient(circle at 25% 25%, #dcfce7 0%, #f0fdf4 45%, #f8fafc 100%)",
          overflow: "hidden",
          padding: "1rem",
        }}
      >
        {/* Subtle map grid */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            opacity: 0.35,
            pointerEvents: "none",
          }}
        >
          {[20, 40, 60, 80].map((pos) => (
            <g key={pos}>
              <line x1={pos} y1="0" x2={pos} y2="100" stroke="#94a3b8" strokeWidth="0.3" />
              <line x1="0" y1={pos} x2="100" y2={pos} stroke="#94a3b8" strokeWidth="0.3" />
            </g>
          ))}
          <path d="M 10 82 Q 45 55 90 22" fill="none" stroke="#64748b" strokeWidth="0.6" strokeDasharray="2 2" />
          <path d="M 18 20 Q 52 50 84 78" fill="none" stroke="#64748b" strokeWidth="0.6" strokeDasharray="2 2" />
        </svg>

        <div
          style={{
            position: "relative",
            zIndex: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.5rem",
          }}
        >
          <span
            style={{
              fontSize: "0.78rem",
              fontWeight: "700",
              padding: "0.25rem 0.6rem",
              borderRadius: "999px",
              backgroundColor: "#ffffff",
              border: "1px solid #cbd5e1",
              color: "#0f172a",
            }}
          >
            Interactive Hub Map • {pickupDate} {pickupTime} ({durationHours}h)
          </span>

          {userLocation ? (
            <span
              style={{
                fontSize: "0.76rem",
                fontWeight: "600",
                padding: "0.22rem 0.55rem",
                borderRadius: "999px",
                backgroundColor: "#dbeafe",
                color: "#1e40af",
              }}
            >
              You: {userLocation.label}
            </span>
          ) : (
            typeof detectUserLocation === "function" && (
              <button
                type="button"
                onClick={detectUserLocation}
                style={{
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  padding: "0.25rem 0.6rem",
                  borderRadius: "999px",
                  backgroundColor: "#ffffff",
                  border: "1px solid #bfdbfe",
                  color: "#1d4ed8",
                  cursor: "pointer",
                }}
              >
                Use My Location
              </button>
            )
          )}
        </div>

        {/* User marker (only rendered when real coordinates are available) */}
        {userPinCoords && (
          <div
            title={userLocation?.label || "Your Location"}
            style={{
              position: "absolute",
              left: `${userPinCoords.x}%`,
              top: `${userPinCoords.y}%`,
              transform: "translate(-50%, -50%)",
              zIndex: 2,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <div
              style={{
                width: "16px",
                height: "16px",
                borderRadius: "50%",
                backgroundColor: "#2563eb",
                border: "3px solid #ffffff",
                boxShadow: "0 0 0 4px rgba(37, 99, 235, 0.25)",
              }}
            />
            <span
              style={{
                marginTop: "0.2rem",
                fontSize: "0.68rem",
                fontWeight: "700",
                backgroundColor: "#1e3a8a",
                color: "#ffffff",
                padding: "0.1rem 0.35rem",
                borderRadius: "4px",
              }}
            >
              You
            </span>
          </div>
        )}

        {/* Hub pins */}
        {visibleHubs.map((hub) => {
          const isSelected = activeHub?.id === hub.id;
          const stats = getHubVehicleStats(hub.id);
          const rawX = Number(hub.mapX ?? 50);
          const rawY = Number(hub.mapY ?? 50);
          const pinX = Math.max(16, Math.min(84, Number.isFinite(rawX) ? rawX : 50));
          const pinY = Math.max(22, Math.min(86, Number.isFinite(rawY) ? rawY : 50));
          const shiftX = pinX >= 66 ? "-85%" : pinX <= 34 ? "-15%" : "-50%";
          const areaText = String(hub.area || hub.name || "Hub").trim();
          const shortArea = areaText.length > 18 ? `${areaText.slice(0, 17).trim()}…` : areaText;
          const fullLabel = `${areaText} • ${stats.availableCount} avail (${hub.distanceKm} km)`;

          return (
            <button
              key={hub.id}
              type="button"
              title={fullLabel}
              onClick={() => setSelectedHubId(hub.id)}
              style={{
                position: "absolute",
                left: `${pinX}%`,
                top: `${pinY}%`,
                transform: `translate(${shiftX}, -50%)`,
                zIndex: isSelected ? 4 : 3,
                maxWidth: "min(230px, 78%)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                padding: "0.38rem 0.65rem",
                borderRadius: "999px",
                border: isSelected ? "2px solid #0f172a" : "1px solid #16A34A",
                backgroundColor: isSelected
                  ? "#16A34A"
                  : stats.availableCount > 0
                  ? "#ffffff"
                  : "#fef2f2",
                color: isSelected ? "#ffffff" : "#0f172a",
                boxShadow: "0 4px 12px rgba(15, 23, 42, 0.14)",
                cursor: "pointer",
                fontSize: "0.75rem",
                fontWeight: "700",
              }}
            >
              {shortArea} • {stats.availableCount} avail ({hub.distanceKm} km)
            </button>
          );
        })}
      </div>

      {/* Selected Hub Details & Vehicles Panel */}
      <div
        style={{
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          backgroundColor: "#ffffff",
          padding: "1.1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.85rem",
        }}
      >
        {activeHub ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#0f172a" }}>
                  {activeHub.name}
                </h2>
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.83rem", color: "#64748b" }}>
                  {activeHub.address || activeHub.area} • <strong>{activeHub.distanceKm} km away</strong>
                </p>
              </div>
              {activeDirectionsUrl ? (
                <a
                  href={activeDirectionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: "600",
                    color: "#16A34A",
                    textDecoration: "none",
                    padding: "0.3rem 0.6rem",
                    borderRadius: "6px",
                    border: "1px solid #bbf7d0",
                    backgroundColor: "#f0fdf4",
                    whiteSpace: "nowrap",
                  }}
                >
                  Directions →
                </a>
              ) : (
                <span
                  title="Directions unavailable (missing hub coordinates and address)"
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: "600",
                    color: "#94a3b8",
                    padding: "0.3rem 0.6rem",
                    borderRadius: "6px",
                    border: "1px solid #e2e8f0",
                    backgroundColor: "#f8fafc",
                    whiteSpace: "nowrap",
                    cursor: "not-allowed",
                  }}
                >
                  Directions unavailable
                </span>
              )}
            </div>

            <div style={{ fontSize: "0.82rem", color: "#475569", fontWeight: "600" }}>
              {activeStats.availableCount} of {activeStats.total} matching vehicle(s) available for{" "}
              {pickupDate} at {pickupTime} ({durationHours}h)
            </div>

            {activeStats.list.length === 0 ? (
              <div
                style={{
                  padding: "1rem",
                  borderRadius: "8px",
                  backgroundColor: "#f8fafc",
                  color: "#64748b",
                  fontSize: "0.85rem",
                }}
              >
                No matching vehicles at this hub for the active category/fuel filters. Try selecting another hub pin or resetting filters.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                {activeStats.list.map((veh) => {
                  const avail = checkVehicleAvailability(veh, pickupDate, pickupTime, durationHours);
                  const estPrice = calculateBaseRental(veh, durationHours);
                  return (
                    <div
                      key={veh.id}
                      style={{
                        padding: "0.75rem 0.9rem",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        backgroundColor: avail.available ? "#ffffff" : "#f8fafc",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.75rem",
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                          <strong style={{ fontSize: "0.92rem", color: "#0f172a" }}>{veh.name}</strong>
                          <span
                            style={{
                              fontSize: "0.7rem",
                              fontWeight: "700",
                              padding: "0.14rem 0.45rem",
                              borderRadius: "999px",
                              backgroundColor: avail.available ? "#dcfce7" : "#fee2e2",
                              color: avail.available ? "#166534" : "#991b1b",
                            }}
                          >
                            {avail.available ? "Available" : avail.reason}
                          </span>
                        </div>
                        <div style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "0.2rem" }}>
                          {veh.category} • {veh.fuelType} • Est. ({durationHours}h):{" "}
                          <strong style={{ color: "#16A34A" }}>₹{estPrice}</strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!avail.available}
                        onClick={() => {
                          setSelectedVehicle(veh);
                          navigate(`/vehicles/${veh.id}`, { state: { vehicle: veh } });
                        }}
                        style={{
                          padding: "0.42rem 0.8rem",
                          borderRadius: "6px",
                          border: "none",
                          backgroundColor: avail.available ? "#16A34A" : "#cbd5e1",
                          color: avail.available ? "#ffffff" : "#475569",
                          fontWeight: "600",
                          fontSize: "0.8rem",
                          cursor: avail.available ? "pointer" : "not-allowed",
                        }}
                      >
                        {avail.available ? "Book" : "Unavailable"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
