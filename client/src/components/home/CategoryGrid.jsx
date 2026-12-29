/**
 * Two-wheeler category cards (Scooter, Electric Two-Wheeler, Commuter Bike, Cruiser Bike)
 * with verified photos, broken-image fallback, and quick navigation.
 */
import { useNavigate } from "react-router-dom";
import { handleVehicleImageError } from "../../utils/imageFallback";

const CATEGORIES = [
  {
    name: "Scooter",
    filterKey: "Scooter",
    subtitle: "Easy city errands & daily commutes",
    tag: "Petrol • From ₹49/hr",
    accentBg: "#f0fdf4",
    accentBorder: "#bbf7d0",
    accentColor: "#16a34a",
    image: "https://commons.wikimedia.org/wiki/Special:FilePath/Honda_Activa_6G.jpg?width=800",
  },
  {
    name: "Electric Two-Wheeler",
    filterKey: "Electric",
    subtitle: "Zero tailpipe emissions & low running cost",
    tag: "EV • From ₹55/hr",
    accentBg: "#f0fdf4",
    accentBorder: "#bbf7d0",
    accentColor: "#15803d",
    image: "https://commons.wikimedia.org/wiki/Special:FilePath/Tvs_i_qube.jpg?width=800",
  },
  {
    name: "Commuter Bike",
    filterKey: "Commuter",
    subtitle: "Balanced mileage for regular travel",
    tag: "Petrol • From ₹65/hr",
    accentBg: "#f8fafc",
    accentBorder: "#e2e8f0",
    accentColor: "#16a34a",
    image: "https://commons.wikimedia.org/wiki/Special:FilePath/Black_Bajaj_Pulsar_200.jpg?width=800",
  },
  {
    name: "Cruiser Bike",
    filterKey: "Cruiser",
    subtitle: "Relaxed highway & weekend rides",
    tag: "Petrol • From ₹99/hr",
    accentBg: "#f0fdf4",
    accentBorder: "#bbf7d0",
    accentColor: "#15803d",
    image: "https://commons.wikimedia.org/wiki/Special:FilePath/Hunter_350_side_view_India_Model.png?width=800",
  },
];

export default function CategoryGrid() {
  const navigate = useNavigate();

  return (
    <section className="home-section">
      <div className="home-container">
        <div className="home-section-header">
          <div>
            <h2 className="home-section-title">Browse by Category</h2>
            <p className="home-section-sub">
              Pick a ride style tailored for quick errands, eco-friendly commutes, or weekend highways.
            </p>
          </div>
        </div>

        <div className="home-category-grid">
          {CATEGORIES.map((cat) => (
            <div
              key={cat.name}
              role="button"
              tabIndex={0}
              onClick={() => navigate("/vehicles", { state: { category: cat.filterKey } })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigate("/vehicles", { state: { category: cat.filterKey } });
                }
              }}
              className="home-category-card"
              style={{ borderTop: `4px solid ${cat.accentColor}` }}
            >
              <div className="home-category-media">
                <img
                  src={cat.image}
                  alt={cat.name}
                  onError={(e) => handleVehicleImageError(e, cat.name, cat.name)}
                />
              </div>

              <div className="home-category-body">
                <div>
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: "0.73rem",
                      fontWeight: "700",
                      padding: "0.2rem 0.58rem",
                      borderRadius: "999px",
                      backgroundColor: cat.accentBg,
                      border: `1px solid ${cat.accentBorder}`,
                      color: cat.accentColor,
                      marginBottom: "0.5rem",
                    }}
                  >
                    {cat.tag}
                  </span>

                  <h3 style={{ margin: "0 0 0.3rem", fontSize: "1.08rem", color: "#0f172a" }}>
                    {cat.name}
                  </h3>
                  <p style={{ margin: 0, fontSize: "0.87rem", color: "#475569", lineHeight: 1.45 }}>
                    {cat.subtitle}
                  </p>
                </div>

                <span
                  style={{
                    fontSize: "0.83rem",
                    fontWeight: "700",
                    color: cat.accentColor,
                    paddingTop: "0.45rem",
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  Explore {cat.name}s →
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
