import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useBooking } from "../context/BookingContext";
import { getTourPackageBySlug, TOUR_PACKAGES } from "../data/tourPackages";
import { handleVehicleImageError } from "../utils/imageFallback";
import { isMongoObjectId } from "../utils/vehicleIds";

export default function PackageDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const booking = useBooking() || {};
  const pkg = getTourPackageBySlug(slug);

  const liveFleet = useMemo(
    () =>
      (Array.isArray(booking.vehicles) ? booking.vehicles : []).filter(
        (v) => isMongoObjectId(v?._id) && !v.retired
      ),
    [booking.vehicles]
  );

  const { recommendedAvailable, categoryMaintenanceCount, alternativeAvailable } =
    useMemo(() => {
      if (!pkg) {
        return {
          recommendedAvailable: [],
          categoryMaintenanceCount: 0,
          alternativeAvailable: [],
        };
      }
      const key = pkg.categoryKey.toLowerCase();
      const categoryVehicles = liveFleet.filter((v) =>
        String(v.category || "").toLowerCase().includes(key)
      );
      const recAvail = categoryVehicles.filter((v) => v.available && !v.maintenance);
      const maintCount = categoryVehicles.filter((v) => v.maintenance || !v.available).length;
      const altAvail = liveFleet.filter(
        (v) => v.available && !v.maintenance && !recAvail.some((r) => r._id === v._id)
      );
      return {
        recommendedAvailable: recAvail,
        categoryMaintenanceCount: maintCount,
        alternativeAvailable: altAvail,
      };
    }, [liveFleet, pkg]);

  const selectableVehicles =
    recommendedAvailable.length > 0 ? recommendedAvailable : alternativeAvailable;
  const [selectedVehicleId, setSelectedVehicleId] = useState("");

  const activeVehicle =
    selectableVehicles.find((v) => String(v._id) === String(selectedVehicleId)) ||
    selectableVehicles[0] ||
    null;

  if (!pkg) {
    return (
      <section style={{ maxWidth: "900px", margin: "3rem auto", padding: "0 1.5rem", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.6rem", fontWeight: 800, color: "#0f172a" }}>
          Tour Package Not Found
        </h1>
        <p style={{ color: "#64748b", marginBottom: "1.25rem" }}>
          The tour package you requested does not exist. Explore our active packages below.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          {TOUR_PACKAGES.map((item) => (
            <Link
              key={item.slug}
              to={`/packages/${item.slug}`}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "10px",
                backgroundColor: "#16a34a",
                color: "#ffffff",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              {item.title}
            </Link>
          ))}
        </div>
      </section>
    );
  }

  const handleBookPackage = () => {
    if (!activeVehicle) {
      booking.setSelectedCategory?.(pkg.categoryKey);
      navigate("/vehicles", { state: { tourPackage: pkg } });
      return;
    }

    booking.setSelectedVehicle?.(activeVehicle);
    if (activeVehicle.hubId) {
      booking.setSelectedHubId?.(activeVehicle.hubId);
    }
    booking.setDurationHours?.(pkg.durationHours);

    navigate("/checkout", {
      state: {
        vehicle: activeVehicle,
        tourPackage: pkg,
      },
    });
  };

  const categoryUnavailable =
    recommendedAvailable.length === 0 && booking.vehicleCatalogStatus !== "loading";

  return (
    <section
      style={{
        maxWidth: "1120px",
        margin: "2rem auto 3.5rem",
        padding: "0 1.5rem",
        textAlign: "left",
      }}
    >
      <div style={{ marginBottom: "1rem", fontSize: "0.84rem", color: "#64748b" }}>
        <Link to="/" style={{ color: "#15803d", fontWeight: 600, textDecoration: "none" }}>
          Home
        </Link>{" "}
        / <span>Tour Packages</span> / <strong style={{ color: "#0f172a" }}>{pkg.title}</strong>
      </div>

      {/* Package Hero Card */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "1.75rem",
          backgroundColor: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "18px",
          padding: "1.25rem",
          boxShadow: "0 10px 30px rgba(15, 23, 42, 0.05)",
          marginBottom: "1.75rem",
        }}
      >
        <div style={{ borderRadius: "14px", overflow: "hidden", minHeight: "260px", maxHeight: "340px" }}>
          <img
            src={pkg.image}
            alt={pkg.title}
            onError={(e) => handleVehicleImageError(e, `${pkg.categoryKey} Bike`, pkg.title)}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1rem" }}>
          <div>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "0.28rem 0.72rem",
                borderRadius: "999px",
                backgroundColor: "#dcfce7",
                color: "#15803d",
                fontSize: "0.76rem",
                fontWeight: 700,
                marginBottom: "0.65rem",
              }}
            >
              {pkg.durationLabel} • Recommended: {pkg.categoryKey}
            </span>
            <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.85rem", fontWeight: 800, color: "#0f172a" }}>
              {pkg.title}
            </h1>
            <p style={{ margin: "0 0 1rem", color: "#475569", fontSize: "0.94rem", lineHeight: 1.55 }}>
              {pkg.summary}
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "0.65rem",
                padding: "0.85rem",
                borderRadius: "12px",
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontSize: "0.82rem",
              }}
            >
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Route</span>
                <strong style={{ color: "#0f172a" }}>{pkg.route}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Distance</span>
                <strong style={{ color: "#0f172a" }}>{pkg.distance}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Difficulty</span>
                <strong style={{ color: "#0f172a" }}>{pkg.difficulty}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Best Season</span>
                <strong style={{ color: "#0f172a" }}>{pkg.bestSeason}</strong>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.85rem",
              paddingTop: "0.75rem",
              borderTop: "1px solid #f1f5f9",
            }}
          >
            <div>
              <span style={{ fontSize: "0.76rem", color: "#64748b", display: "block" }}>
                Package Starting Rate
              </span>
              <strong style={{ fontSize: "1.5rem", fontWeight: 800, color: "#16a34a" }}>
                ₹{pkg.price.toLocaleString("en-IN")}
              </strong>
              <span style={{ fontSize: "0.82rem", color: "#64748b" }}> / {pkg.durationDays} days</span>
            </div>

            <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
              <Link
                to="/vehicles"
                style={{
                  padding: "0.7rem 1.05rem",
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  fontWeight: 700,
                  fontSize: "0.86rem",
                  textDecoration: "none",
                }}
              >
                Browse Fleet
              </Link>
              <button
                type="button"
                onClick={handleBookPackage}
                disabled={booking.vehicleCatalogStatus === "loading"}
                style={{
                  padding: "0.72rem 1.25rem",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: "#16a34a",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "0.9rem",
                  cursor: "pointer",
                }}
              >
                {activeVehicle ? "Book This Package →" : "Choose Available Bike →"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Itinerary & Inclusions */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "1.25rem",
          marginBottom: "1.75rem",
        }}
      >
        <div
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            padding: "1.25rem",
          }}
        >
          <h2 style={{ margin: "0 0 0.85rem", fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
            Itinerary Highlights
          </h2>
          <ul style={{ margin: 0, paddingLeft: "1.15rem", display: "grid", gap: "0.55rem", color: "#334155", fontSize: "0.88rem" }}>
            {pkg.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            padding: "1.25rem",
          }}
        >
          <h2 style={{ margin: "0 0 0.85rem", fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
            Package Inclusions
          </h2>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: "0.55rem", color: "#334155", fontSize: "0.88rem" }}>
            {pkg.inclusions.map((inc) => (
              <li key={inc} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span style={{ color: "#16a34a", fontWeight: 800 }}>✓</span>
                <span>{inc}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Eligible / Alternative Vehicles */}
      <div
        style={{
          backgroundColor: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "14px",
          padding: "1.25rem",
        }}
      >
        <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
          {recommendedAvailable.length > 0
            ? `Available ${pkg.categoryKey} Bikes for This Package`
            : "Select an Available Bike for This Package"}
        </h2>

        {categoryUnavailable && (
          <div
            role="status"
            style={{
              margin: "0.65rem 0 1rem",
              padding: "0.75rem 0.95rem",
              borderRadius: "10px",
              backgroundColor: "#fffbeb",
              border: "1px solid #fde68a",
              color: "#92400e",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            {categoryMaintenanceCount > 0
              ? `Our ${pkg.categoryKey} bikes are currently under maintenance or booked. You can pick any available alternative bike below to book the ${pkg.title} package.`
              : `No ${pkg.categoryKey} bikes are currently free — pick an available alternative bike below to proceed with ${pkg.title}.`}
          </div>
        )}

        {booking.vehicleCatalogStatus === "loading" ? (
          <p style={{ color: "#64748b", fontSize: "0.88rem" }}>Loading live fleet availability...</p>
        ) : selectableVehicles.length === 0 ? (
          <p style={{ color: "#64748b", fontSize: "0.88rem" }}>
            All bikes are currently booked or under maintenance. Check back shortly or browse our full fleet.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "0.95rem",
              marginTop: "0.85rem",
            }}
          >
            {selectableVehicles.slice(0, 6).map((vehicle) => {
              const isSelected = activeVehicle?._id === vehicle._id;
              return (
                <button
                  key={vehicle._id}
                  type="button"
                  onClick={() => setSelectedVehicleId(vehicle._id)}
                  style={{
                    textAlign: "left",
                    padding: "0.9rem",
                    borderRadius: "12px",
                    border: isSelected ? "2px solid #16a34a" : "1px solid #e2e8f0",
                    backgroundColor: isSelected ? "#f0fdf4" : "#ffffff",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.35rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                    <strong style={{ color: "#0f172a", fontSize: "0.94rem" }}>{vehicle.name}</strong>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        padding: "0.18rem 0.5rem",
                        borderRadius: "999px",
                        backgroundColor: "#dcfce7",
                        color: "#15803d",
                      }}
                    >
                      {vehicle.category}
                    </span>
                  </div>
                  <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                    {vehicle.hubName || vehicle.hub || "Chandigarh Hub"} • {vehicle.fuelType}
                  </span>
                  <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "#15803d", marginTop: "0.2rem" }}>
                    ₹{Number(vehicle.dailyRate ?? 499).toLocaleString("en-IN")}/day
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
