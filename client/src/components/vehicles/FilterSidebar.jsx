/**
 * Filter sidebar for narrowing down bikes and scooters by hub,
 * category, fuel type, and instant availability.
 */
import { PICKUP_HUBS } from "../../data/mockVehicles";

const CATEGORIES = ["All", "Scooter", "Electric Two-Wheeler", "Commuter Bike", "Cruiser Bike"];
const FUEL_TYPES = ["All", "Petrol", "Electric"];

export default function FilterSidebar({ filters, setFilters, onReset }) {
  return (
    <aside
      style={{
        padding: "1.25rem",
        border: "1px solid #e2e8f0",
        borderRadius: "10px",
        backgroundColor: "#ffffff",
        height: "fit-content",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1rem",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "1.05rem", color: "#0f172a" }}>Filters</h2>
        <button
          type="button"
          onClick={onReset}
          style={{
            background: "none",
            border: "none",
            color: "#16A34A",
            fontWeight: "600",
            cursor: "pointer",
            fontSize: "0.85rem",
          }}
        >
          Reset
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "0.85rem" }}>
          Pickup Hub
          <select
            value={filters.hubId}
            onChange={(e) => setFilters((prev) => ({ ...prev, hubId: e.target.value }))}
            style={{ padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          >
            <option value="all">All Hubs</option>
            {PICKUP_HUBS.map((hub) => (
              <option key={hub.id} value={hub.id}>
                {hub.name}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "0.85rem" }}>
          Category
          <select
            value={filters.category}
            onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
            style={{ padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "0.85rem" }}>
          Fuel Type
          <select
            value={filters.fuelType}
            onChange={(e) => setFilters((prev) => ({ ...prev, fuelType: e.target.value }))}
            style={{ padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          >
            {FUEL_TYPES.map((fuel) => (
              <option key={fuel} value={fuel}>
                {fuel}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem" }}>
          <input
            type="checkbox"
            checked={filters.onlyAvailable}
            onChange={(e) => setFilters((prev) => ({ ...prev, onlyAvailable: e.target.checked }))}
          />
          Show available only
        </label>
      </div>
    </aside>
  );
}