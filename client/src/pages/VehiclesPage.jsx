/**
 * Our Bikes catalogue page matching the white + green (#16A34A) layout:
 * - Soft-mint top banner ("Our Bikes / Find the perfect bike or scooter for your journey")
 * - Left Filters sidebar (Vehicle Type, Fuel Type, Price Range, Hub/GPS & Slot window)
 * - Right Sort By + List/Map toggle + clean 2-column bike/scooter cards
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useBooking } from "../context/BookingContext";
import { clampNotPastDate, clampNotPastTimeForDate, getNowLocalTimeStr, getTodayLocalDateStr } from "../utils/dateUtils";
import { calculateBaseRental, STANDARD_PRICING_TIERS } from "../utils/pricing";
import { handleVehicleImageError } from "../utils/imageFallback";
import HubMapView from "../components/vehicles/HubMapView";
import "./VehiclesPage.css";

const VEHICLE_TYPES = [
  "Scooter",
  "Commuter",
  "Sports",
  "Cruiser",
  "Touring",
  "Electric",
];
const CATEGORY_ALIASES = {
  all: "All",
  scooter: "Scooter",
  scooters: "Scooter",
  commuter: "Commuter",
  "commuter bike": "Commuter",
  "commuter bikes": "Commuter",
  sports: "Sports",
  sport: "Sports",
  "sports bike": "Sports",
  cruiser: "Cruiser",
  "cruiser bike": "Cruiser",
  "cruiser bikes": "Cruiser",
  touring: "Touring",
  tourer: "Touring",
  "touring bike": "Touring",
  electric: "Electric",
  "electric two-wheeler": "Electric",
  "electric two wheeler": "Electric",
  ev: "Electric",
};

function normalizeVehicleCategory(rawCategory) {
  const cleaned = String(rawCategory || "").trim().toLowerCase();
  if (!cleaned) return "";
  if (CATEGORY_ALIASES[cleaned]) return CATEGORY_ALIASES[cleaned];
  const matched = VEHICLE_TYPES.find(
    (type) => type.toLowerCase() === cleaned || cleaned.includes(type.toLowerCase())
  );
  return matched || "";
}
const CATEGORY_PILLS = ["All", ...VEHICLE_TYPES];
const FUEL_TYPES = ["All", "Petrol", "Electric"];
const PRICE_RANGES = [
  { id: "all", label: "All Prices" },
  { id: "under650", label: "Under ₹650 / day" },
  { id: "650to850", label: "₹650 – ₹850 / day" },
  { id: "over850", label: "₹850+ / day" },
];
const BANNER_BIKE =
  "https://images.unsplash.com/photo-1558981359-219d6364c9c8?auto=format&fit=crop&w=900&q=80";

export default function VehiclesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { wishlist = [], toggleWishlist } = useAuth();
  const {
    hubs,
    hubsLoading,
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
    vehicles,
    vehicleCatalogStatus,
    refreshVehicles,
    setSelectedVehicle,
    selectedCategory,
    setSelectedCategory,
    selectedFuelType,
    setSelectedFuelType,
    pickupDate,
    setPickupDate,
    pickupTime,
    setPickupTime,
    durationHours,
    setDurationHours,
    checkVehicleAvailability,
  } = useBooking();

  const [viewMode, setViewMode] = useState("list");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [selectedTypes, setSelectedTypes] = useState(() => {
    const params = new URLSearchParams(location.search);
    const rawCat =
      location.state?.category ||
      location.state?.tourPackage?.categoryKey ||
      params.get("category") ||
      params.get("type");
    const normalized = normalizeVehicleCategory(rawCat);
    return normalized && normalized !== "All" ? [normalized] : [];
  });
  const [priceRange, setPriceRange] = useState("all");
  const [sortBy, setSortBy] = useState("popular");

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const rawCat =
      location.state?.category ??
      location.state?.tourPackage?.categoryKey ??
      params.get("category") ??
      params.get("type");
    if (rawCat !== undefined && rawCat !== null) {
      const normalized = normalizeVehicleCategory(rawCat);
      setSelectedCategory(!normalized || normalized === "All" ? "All" : normalized);
      setSelectedTypes(normalized && normalized !== "All" ? [normalized] : []);
    }
  }, [location.key, location.search, location.state, setSelectedCategory]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const dateParam = params.get("date");
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      setPickupDate?.(dateParam);
    }
    const hubParam = params.get("hub") || location.state?.hubId || "";
    const locParam =
      params.get("loc") ||
      location.state?.pickupLocation ||
      location.state?.selectedPlace?.label ||
      "";
    const latRaw = params.get("lat") ?? location.state?.selectedPlace?.lat;
    const lngRaw = params.get("lng") ?? location.state?.selectedPlace?.lng;
    const latNum = latRaw != null && latRaw !== "" ? Number(latRaw) : NaN;
    const lngNum = lngRaw != null && lngRaw !== "" ? Number(lngRaw) : NaN;

    if (!hubParam && !locParam && (!Number.isFinite(latNum) || !Number.isFinite(lngNum))) {
      return;
    }

    if (hubParam && (hubParam === "all" || (hubs || []).some((h) => h.id === hubParam))) {
      setSelectedHubId?.(hubParam);
      setAreaQuery?.("");
      return;
    }

    if (Number.isFinite(latNum) && Number.isFinite(lngNum) && Array.isArray(hubs) && hubs.length > 0) {
      const nearestHub = hubs.reduce((nearest, hub) => {
        if (typeof hub.lat !== "number" || typeof hub.lng !== "number") return nearest;
        const dHub = Math.hypot(hub.lat - latNum, hub.lng - lngNum);
        const dNearest =
          typeof nearest?.lat === "number" && typeof nearest?.lng === "number"
            ? Math.hypot(nearest.lat - latNum, nearest.lng - lngNum)
            : Infinity;
        return dHub < dNearest ? hub : nearest;
      }, hubs[0]);

      if (nearestHub?.id) {
        setSelectedHubId?.(nearestHub.id);
        setAreaQuery?.("");
        return;
      }
    }

    if (locParam && Array.isArray(hubs)) {
      const locLower = locParam.trim().toLowerCase();
      const matchedHub = hubs.find((h) => {
        const hay = `${h.name || ""} ${h.address || ""} ${h.city || ""}`.toLowerCase();
        return hay.includes(locLower);
      });
      if (matchedHub?.id) {
        setSelectedHubId?.(matchedHub.id);
        setAreaQuery?.("");
      } else {
        setSelectedHubId?.("all");
        setAreaQuery?.(locParam.trim());
      }
    }
  }, [location.key, location.search, location.state, hubs, setSelectedHubId, setAreaQuery]);

  const handleCategoryPill = (cat) => {
    if (cat === "All") {
      setSelectedCategory("All");
      setSelectedTypes([]);
      return;
    }
    setSelectedCategory(cat);
    setSelectedTypes([cat]);
  };

  const toggleType = (typeName) => {
    setSelectedCategory("All");
    setSelectedTypes((prev) =>
      prev.includes(typeName) ? prev.filter((t) => t !== typeName) : [...prev, typeName]
    );
  };

  const resetFilters = () => {
    setSelectedCategory("All");
    setSelectedFuelType("All");
    setSelectedTypes([]);
    setPriceRange("all");
    setOnlyAvailable(false);
    setAreaQuery("");
    setMaxDistanceKm(10);
    setSelectedHubId?.("all");
  };

  const didMountFilterRef = useRef(false);
  useEffect(() => {
    if (!refreshVehicles) return undefined;
    const isAllHubs = !selectedHubId || selectedHubId === "all";
    const activeHub = !isAllHubs
      ? (hubs || []).find((h) => h.id === selectedHubId) || null
      : null;
    const categoryParam =
      selectedTypes.length === 1
        ? selectedTypes[0]
        : selectedTypes.length === 0 &&
          selectedCategory &&
          selectedCategory !== "All" &&
          selectedCategory !== "Electric Two-Wheeler"
        ? selectedCategory
        : undefined;
    const fuelParam =
      selectedFuelType && selectedFuelType !== "All"
        ? selectedFuelType
        : selectedCategory === "Electric Two-Wheeler"
        ? "Electric"
        : undefined;
    const statusParam = onlyAvailable ? "available" : undefined;

    if (!didMountFilterRef.current) {
      didMountFilterRef.current = true;
      if (!activeHub?.name && !categoryParam && !fuelParam && !statusParam) {
        return undefined;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      refreshVehicles(
        {
          hub: activeHub?.name,
          category: categoryParam,
          fuelType: fuelParam,
          status: statusParam,
        },
        controller.signal
      );
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    refreshVehicles,
    hubs,
    selectedHubId,
    selectedCategory,
    selectedTypes,
    selectedFuelType,
    onlyAvailable,
  ]);

  const filteredVehicles = useMemo(() => {
    const allowedHubIds = new Set(filteredHubs.map((h) => h.id));
    const isAllHubs = !selectedHubId || selectedHubId === "all";
    const activeHub = !isAllHubs
      ? (hubs || []).find((h) => h.id === selectedHubId) || null
      : null;

    const list = vehicles.filter((v) => {
      if (!v || v.retired) return false;

      const typeMatch =
        selectedTypes.length > 0
          ? selectedTypes.includes(v.category)
          : selectedCategory === "All" ||
            v.category === selectedCategory ||
            v.category.toLowerCase().includes(selectedCategory.toLowerCase()) ||
            (selectedCategory === "Electric Two-Wheeler" && v.fuelType === "Electric");

      const fuelMatch =
        selectedFuelType === "All" || v.fuelType === selectedFuelType;

      const daily = Number(v.dailyRate ?? 499);
      const priceMatch =
        priceRange === "all" ||
        (priceRange === "under650" && daily < 650) ||
        (priceRange === "650to850" && daily >= 650 && daily <= 850) ||
        (priceRange === "over850" && daily > 850);

      const hubMatch = isAllHubs
        ? filteredHubs.length === 0
          ? false
          : allowedHubIds.has(v.hubId) ||
            (!v.hubId && !areaQuery.trim() && maxDistanceKm >= 10)
        : v.hubId === selectedHubId ||
          (activeHub &&
            String(v.hubName || v.hub || "")
              .trim()
              .toLowerCase() === activeHub.name.toLowerCase());

      const availMatch =
        !onlyAvailable ||
        checkVehicleAvailability(v, pickupDate, pickupTime, durationHours).available;

      return typeMatch && fuelMatch && priceMatch && hubMatch && availMatch;
    });

    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => (a.dailyRate ?? 499) - (b.dailyRate ?? 499));
    }
    if (sortBy === "price-desc") {
      return [...list].sort((a, b) => (b.dailyRate ?? 499) - (a.dailyRate ?? 499));
    }
    return [...list];
  }, [
    vehicles,
    hubs,
    filteredHubs,
    selectedHubId,
    selectedTypes,
    selectedCategory,
    selectedFuelType,
    priceRange,
    onlyAvailable,
    checkVehicleAvailability,
    pickupDate,
    pickupTime,
    durationHours,
    sortBy,
    areaQuery,
    maxDistanceKm,
  ]);

  const handleViewDetails = (vehicle) => {
    if (!vehicle?.id && !vehicle?._id) return;
    setSelectedVehicle?.(vehicle);
    if (vehicle.hubId) {
      setSelectedHubId?.(vehicle.hubId);
    }
    navigate(`/vehicles/${vehicle.id || vehicle._id}`, { state: { vehicle } });
  };

  const handleQuickCheckout = (vehicle, isAvailable) => {
    if (!isAvailable || (!vehicle?.id && !vehicle?._id)) return;
    setSelectedVehicle?.(vehicle);
    if (vehicle.hubId) {
      setSelectedHubId?.(vehicle.hubId);
    }
    navigate("/checkout", { state: { vehicle } });
  };

  return (
    <section className="vehicles-page">
      <div className="vehicles-container">
        {/* Soft-Mint Top Banner */}
        <div className="vehicles-banner">
          <div className="vehicles-banner-copy">
            <h1 className="vehicles-title">Our Bikes &amp; Scooters</h1>
            <p className="vehicles-subtitle">
              Find the perfect bike, scooter, or electric two-wheeler for your journey.
            </p>
          </div>
          <div className="vehicles-banner-img">
            <img
              src={BANNER_BIKE}
              alt="Motorcycle ready for rent"
              onError={(e) => handleVehicleImageError(e, "Cruiser Bike", "Our Bikes")}
            />
          </div>
        </div>

        {/* Main 2-Column Discovery Layout */}
        <div className="vehicles-layout">
          {/* Left Filters Sidebar */}
          <aside className="vehicles-sidebar">
            <div className="vehicles-sidebar-head">
              <h2>Filters</h2>
              <button type="button" onClick={resetFilters} className="vehicles-reset-link">
                Reset
              </button>
            </div>

            <div className="vehicles-filter-group">
              <h3>Vehicle Category</h3>
              <label className="vehicles-check-row">
                <input
                  type="checkbox"
                  checked={selectedTypes.length === 0 && selectedCategory === "All"}
                  onChange={() => handleCategoryPill("All")}
                />
                <span>All Bikes &amp; Scooters</span>
              </label>
              {VEHICLE_TYPES.map((typeName) => (
                <label key={typeName} className="vehicles-check-row">
                  <input
                    type="checkbox"
                    checked={selectedTypes.includes(typeName)}
                    onChange={() => toggleType(typeName)}
                  />
                  <span>{typeName}</span>
                </label>
              ))}
            </div>

            <div className="vehicles-filter-group">
              <h3>Fuel Type</h3>
              <select
                value={selectedFuelType}
                onChange={(e) => setSelectedFuelType(e.target.value)}
                className="vehicles-control"
              >
                {FUEL_TYPES.map((fuel) => (
                  <option key={fuel} value={fuel}>
                    {fuel}
                  </option>
                ))}
              </select>
            </div>

            <div className="vehicles-filter-group">
              <h3>Price Range</h3>
              {PRICE_RANGES.map((rng) => (
                <label key={rng.id} className="vehicles-check-row">
                  <input
                    type="radio"
                    name="priceRange"
                    checked={priceRange === rng.id}
                    onChange={() => setPriceRange(rng.id)}
                  />
                  <span>{rng.label}</span>
                </label>
              ))}
            </div>

            <div className="vehicles-filter-group">
              <h3>Hub &amp; Ride Slot</h3>

              <button
                type="button"
                onClick={detectUserLocation}
                disabled={locationStatus.loading}
                className="vehicles-gps-btn"
              >
                {locationStatus.loading ? "Detecting GPS..." : "Use Current Location"}
              </button>

              {userLocation && (
                <div className="vehicles-gps-meta">
                  <span>{userLocation.label}</span>
                  <button type="button" onClick={clearUserLocation} className="vehicles-gps-reset">
                    Reset
                  </button>
                </div>
              )}

              {locationStatus.error && (
                <p className="vehicles-location-error">{locationStatus.error}</p>
              )}

              <label className="vehicles-field-label">
                Area / Landmark
                <input
                  type="text"
                  value={areaQuery}
                  onChange={(e) => setAreaQuery(e.target.value)}
                  placeholder="Sector 17, Elante..."
                  className="vehicles-control"
                />
              </label>

              <label className="vehicles-field-label">
                <span>Max Distance: <strong>{maxDistanceKm} km</strong></span>
                <input
                  type="range"
                  min="1"
                  max="15"
                  step="0.5"
                  value={maxDistanceKm}
                  onChange={(e) => setMaxDistanceKm(e.target.value)}
                  className="vehicles-range"
                />
              </label>

              <label className="vehicles-field-label">
                Pickup Hub ({filteredHubs.length}){hubsLoading ? " · Syncing..." : ""}
                <select
                  value={selectedHubId || "all"}
                  onChange={(e) => setSelectedHubId(e.target.value)}
                  className="vehicles-control"
                >
                  {filteredHubs.length === 0 ? (
                    <option value="">No hubs within {maxDistanceKm} km</option>
                  ) : (
                    <>
                      <option value="all">All Hubs</option>
                      {filteredHubs.map((hub) => (
                        <option key={hub.id} value={hub.id}>
                          {hub.name} ({hub.distanceKm} km)
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </label>

              <label className="vehicles-field-label">
                Pickup Date
                <input
                  type="date"
                  min={getTodayLocalDateStr()}
                  value={clampNotPastDate(pickupDate) || getTodayLocalDateStr()}
                  onChange={(e) => {
                    const today = getTodayLocalDateStr();
                    const nextDate = e.target.value ? clampNotPastDate(e.target.value, today) : today;
                    setPickupDate(nextDate);
                    setPickupTime(clampNotPastTimeForDate(nextDate, pickupTime));
                  }}
                  className="vehicles-control"
                />
              </label>

              <div className="vehicles-mini-row">
                <label className="vehicles-field-label">
                  Time
                  <input
                    type="time"
                    min={pickupDate === getTodayLocalDateStr() ? getNowLocalTimeStr() : undefined}
                    value={pickupTime}
                    onChange={(e) => setPickupTime(clampNotPastTimeForDate(pickupDate, e.target.value))}
                    className="vehicles-control"
                  />
                </label>

                <label className="vehicles-field-label">
                  Hours
                  <select
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="vehicles-control"
                  >
                    {STANDARD_PRICING_TIERS.map((s) => (
                      <option key={s.hours} value={s.hours}>
                        {s.hours}h
                      </option>
                    ))}
                    <option value={72}>72h (3 Days)</option>
                    <option value={168}>168h (7 Days)</option>
                    <option value={720}>720h (30 Days)</option>
                  </select>
                </label>
              </div>

              <label className="vehicles-check-row">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(e) => setOnlyAvailable(e.target.checked)}
                />
                <span>Available for slot only</span>
              </label>
            </div>
          </aside>

          {/* Right Catalog Column */}
          <div>
            <div className="vehicles-cat-bar" role="group" aria-label="Filter by category">
              {CATEGORY_PILLS.map((cat) => {
                const isActive =
                  cat === "All"
                    ? selectedTypes.length === 0 && selectedCategory === "All"
                    : selectedTypes.includes(cat) ||
                      (selectedTypes.length === 0 && selectedCategory === cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryPill(cat)}
                    className={`vehicles-cat-pill ${isActive ? "is-active" : ""}`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="vehicles-topbar">
              <div className="vehicles-count">
                Showing <strong>{filteredVehicles.length}</strong> vehicles
                {selectedHub ? ` • Active: ${selectedHub.name}` : ""}
              </div>

              <div className="vehicles-topbar-actions">
                <label className="vehicles-sort-label">
                  <span>Sort By:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="vehicles-sort-select"
                  >
                    <option value="popular">Popular First</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </label>

                <div className="vehicles-view-toggle" role="group" aria-label="Discovery view mode">
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`vehicles-view-btn ${viewMode === "list" ? "is-active" : ""}`}
                  >
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("map")}
                    className={`vehicles-view-btn ${viewMode === "map" ? "is-active" : ""}`}
                  >
                    Map
                  </button>
                </div>
              </div>
            </div>

            {viewMode === "map" ? (
              <div className="vehicles-map-shell">
                <HubMapView vehicles={filteredVehicles} />
              </div>
            ) : vehicleCatalogStatus === "loading" && filteredVehicles.length === 0 ? (
              <div className="vehicles-grid" aria-label="Loading vehicles">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <article key={`veh-skel-${idx}`} className="vehicles-card is-skeleton" aria-hidden="true">
                    <div className="vehicles-skel-photo" />
                    <div className="vehicles-skel-line is-kicker" />
                    <div className="vehicles-skel-line is-title" />
                    <div className="vehicles-skel-line is-meta" />
                    <div className="vehicles-skel-line is-price" />
                  </article>
                ))}
              </div>
            ) : filteredVehicles.length === 0 ? (
              <div className="vehicles-empty-state">
                No bikes or scooters match the active filters. Try clearing filters or increasing Max Distance.
              </div>
            ) : (
              <div className="vehicles-grid">
                {filteredVehicles.map((vehicle) => {
                  const hubMatch = (hubs || []).find((h) => h.id === vehicle.hubId);
                  const displayHub = hubMatch || selectedHub || null;
                  const dailyRate = Number(vehicle.dailyRate ?? 499);
                  const baseRental = calculateBaseRental(vehicle, durationHours);
                  const availability = checkVehicleAvailability(
                    vehicle,
                    pickupDate,
                    pickupTime,
                    durationHours
                  );
                  const favId = String(vehicle._id || vehicle.id);
                  const liked = wishlist.includes(favId);
                  const specTags = [...new Set(
                    (vehicle.specTags || [
                      vehicle.transmission,
                      vehicle.category,
                      vehicle.fuelType,
                    ]).filter(Boolean)
                  )];
                  const reviewSummary =
                    Number.isFinite(Number(vehicle.rating)) && Number(vehicle.reviewsCount) > 0
                      ? `★ ${vehicle.rating} (${Number(vehicle.reviewsCount).toLocaleString("en-IN")} reviews) • `
                      : "";
                  const inclusionDetails = [
                    ...(Array.isArray(vehicle.includedPerks) ? vehicle.includedPerks : []),
                    Number(vehicle.kmLimitPerDay) > 0
                      ? `${Number(vehicle.kmLimitPerDay)} km/day limit`
                      : "",
                  ].filter(Boolean).join(" • ");

                  return (
                    <article
                      key={vehicle.id}
                      className={`vehicles-card ${availability.available ? "" : "is-unavailable"}`}
                    >
                      <button
                        type="button"
                        aria-label={`Favourite ${vehicle.name}`}
                        className={`vehicles-fav-btn ${liked ? "is-liked" : ""}`}
                        onClick={() => toggleWishlist?.(favId)}
                      >
                        {liked ? "♥" : "♡"}
                      </button>

                      <div className="vehicles-card-media" onClick={() => handleViewDetails(vehicle)}>
                        <img
                          src={vehicle.image}
                          alt={vehicle.name}
                          onError={(e) =>
                            handleVehicleImageError(e, vehicle.category, vehicle.name)
                          }
                        />
                      </div>

                      <div className="vehicles-card-body">
                        <div>
                          <div className="vehicles-card-kicker">
                            {vehicle.specLine ||
                              [vehicle.engineOrRange, vehicle.transmission, vehicle.fuelType]
                                .filter(Boolean)
                                .join(" • ")}
                          </div>
                          <h2 className="vehicles-card-title">{vehicle.name}</h2>

                          <div className="vehicles-spec-tags">
                            {specTags.map((tag) => (
                              <span key={tag} className="vehicles-spec-tag">
                                {tag}
                              </span>
                            ))}
                          </div>

                          <p className="vehicles-card-price">
                            <strong>₹{dailyRate.toLocaleString("en-IN")}</strong> <span>/ day</span>
                            <small> • {durationHours}h slot: ₹{baseRental.toLocaleString("en-IN")}</small>
                          </p>

                          <p className="vehicles-card-hub">
                            {reviewSummary}
                            {displayHub?.name || vehicle.hubName}
                          </p>

                          {inclusionDetails && (
                            <p className="vehicles-inclusions">✓ {inclusionDetails}</p>
                          )}

                          {!availability.available && (
                            <span className="vehicles-status-badge is-blocked">
                              {availability.reason}
                            </span>
                          )}
                        </div>

                        <div className="vehicles-card-actions">
                          <button
                            type="button"
                            onClick={() => handleViewDetails(vehicle)}
                            className={`vehicles-btn-primary ${
                              availability.available ? "" : "is-muted"
                            }`}
                          >
                            {availability.available ? "Rent Now" : "View Details"}
                          </button>

                          <button
                            type="button"
                            disabled={!availability.available}
                            onClick={() => handleQuickCheckout(vehicle, availability.available)}
                            className="vehicles-btn-secondary"
                          >
                            Checkout
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
