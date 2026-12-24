/**
 * MotoRide HomePage — White + Green (#16A34A) Two-Wheeler Rental Landing Page
 * Structure:
 * 1. Hero ("Rent a Bike. Explore More."), curved green road visual, location + date search pill & 4 trust items
 * 2. Choose Your Ride (5-card two-wheeler grid)
 * 3–6A. Complementary sections via HomeExtraSections (Tour Destinations, Trusted Partner, 3 Simple Steps, Rider Reviews)
 * 6B. Pre-Footer "Ride Safe, Ride Happy!" green banner
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HUB_LOCATIONS, useBooking } from "../context/BookingContext";
import { clampNotPastDate, getTodayLocalDateStr } from "../utils/dateUtils";
import { handleVehicleImageError } from "../utils/imageFallback";
import { isMongoObjectId } from "../utils/vehicleIds";
import heroBannerImg from "../assets/hero-rider.jpg";
import HomeExtraSections from "../components/home/HomeExtraSections";
import "./HomePage.css";

const HERO_TRUST_ITEMS = [
  {
    label: "Safe & Secure Rides",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    label: "24/7 Support",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
      </svg>
    ),
  },
  {
    label: "Instant Booking",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
  {
    label: "Best Prices",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const booking = useBooking() || {};

  const hubs =
    Array.isArray(booking.hubs) && booking.hubs.length > 0 ? booking.hubs : HUB_LOCATIONS;
  const featuredBikes = (Array.isArray(booking.vehicles) ? booking.vehicles : [])
    .filter((vehicle) => isMongoObjectId(vehicle?._id) && vehicle.available && !vehicle.retired)
    .slice(0, 5);

  const todayDate = getTodayLocalDateStr();
  const [locationQuery, setLocationQuery] = useState("");
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [dateInputActive, setDateInputActive] = useState(false);
  const [searchError, setSearchError] = useState("");
  const locFieldRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (locFieldRef.current && !locFieldRef.current.contains(event.target)) {
        setSuggestionsOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    const q = locationQuery.trim();
    if (!suggestionsOpen || q.length < 1) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPlacesLoading(true);
      setPlacesError("");
      const qLower = q.toLowerCase();
      const qTokens = qLower.split(/\s+/).filter(Boolean);
      const numberTokens = qTokens.filter((token) => /\d/.test(token));
      const googleMapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();

      const rankPlace = (primary, secondary, isIndia) => {
        const fullText = `${primary} ${secondary}`.toLowerCase();
        let score = isIndia ? 20 : 0;
        if (primary.toLowerCase() === qLower) score += 60;
        else if (primary.toLowerCase().startsWith(qLower)) score += 35;
        else if (fullText.includes(qLower)) score += 25;

        for (const token of qTokens) {
          if (fullText.includes(token)) score += 8;
        }

        if (numberTokens.length > 0) {
          const matchedAllNumbers = numberTokens.every((numTok) => {
            const escaped = numTok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(fullText) || fullText.includes(numTok);
          });
          score += matchedAllNumbers ? 60 : -100;
        }

        return score;
      };

      const fetchGooglePlaces = async () => {
        const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": googleMapsApiKey,
            "X-Goog-FieldMask":
              "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat",
          },
          body: JSON.stringify({
            input: q,
            includedRegionCodes: ["in"],
            languageCode: "en",
          }),
        });
        if (!res.ok) throw new Error(`Google Places HTTP ${res.status}`);
        const data = await res.json();
        const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
        return suggestions
          .map((item, index) => {
            const pred = item?.placePrediction;
            if (!pred) return null;
            const primary =
              pred.structuredFormat?.mainText?.text ||
              pred.text?.text ||
              "";
            const secondary = pred.structuredFormat?.secondaryText?.text || "";
            const fullAddress =
              pred.text?.text || [primary, secondary].filter(Boolean).join(", ");
            return {
              id: `gplaces-${pred.placeId || index}`,
              placeId: pred.placeId || "",
              primary: primary || fullAddress || q,
              secondary,
              label: primary && secondary ? `${primary}, ${secondary}` : fullAddress || q,
              address: fullAddress || q,
              lat: null,
              lng: null,
              score: 1000 - index,
            };
          })
          .filter((item) => Boolean(item && item.primary));
      };

      const fetchPhoton = async () => {
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en&lat=30.7333&lon=76.7794`,
          {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          }
        );
        if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
        const data = await res.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        return features
          .map((feature, index) => {
            const props = feature?.properties || {};
            const coords = feature?.geometry?.coordinates || [];
            const lng = Number(coords[0]);
            const lat = Number(coords[1]);
            const primary =
              props.name ||
              props.street ||
              props.district ||
              props.locality ||
              props.city ||
              props.town ||
              "";
            const cityPart = props.city || props.town || props.county || "";
            const secondaryParts = [
              cityPart && cityPart !== primary ? cityPart : "",
              props.state || "",
              props.postcode || "",
            ].filter(Boolean);
            const secondary = secondaryParts.join(", ");
            const isIndia = props.countrycode === "IN" || props.country === "India";
            const labelParts = [primary, cityPart && cityPart !== primary ? cityPart : props.state]
              .filter(Boolean);
            return {
              id: `photon-${props.osm_id || index}-${lat}-${lng}`,
              primary: primary || secondary || q,
              secondary,
              label: labelParts.join(", ") || secondary || q,
              address: [primary, secondary].filter(Boolean).join(", "),
              lat: Number.isFinite(lat) ? lat : null,
              lng: Number.isFinite(lng) ? lng : null,
              score: rankPlace(primary, secondary, isIndia),
            };
          })
          .filter((item) => Boolean(item.primary) && (numberTokens.length === 0 || item.score > 0));
      };

      const fetchNominatim = async () => {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&countrycodes=in&limit=6&addressdetails=1`,
          {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          }
        );
        if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
        const rows = await res.json();
        if (!Array.isArray(rows)) return [];
        return rows
          .map((row, index) => {
            const addr = row?.address || {};
            const primary =
              row.name ||
              addr.suburb ||
              addr.neighbourhood ||
              addr.road ||
              addr.city ||
              addr.town ||
              addr.village ||
              (row.display_name ? row.display_name.split(",")[0].trim() : "");
            const cityPart = addr.city || addr.town || addr.state_district || addr.county || "";
            const secondaryParts = [
              cityPart && cityPart !== primary ? cityPart : "",
              addr.state || "",
              addr.postcode || "",
            ].filter(Boolean);
            const secondary = secondaryParts.join(", ");
            const lat = Number(row.lat);
            const lng = Number(row.lon);
            const labelParts = [primary, cityPart && cityPart !== primary ? cityPart : addr.state]
              .filter(Boolean);
            return {
              id: `nom-${row.place_id || index}-${lat}-${lng}`,
              primary: primary || secondary || q,
              secondary,
              label: labelParts.join(", ") || secondary || q,
              address: row.display_name || [primary, secondary].filter(Boolean).join(", "),
              lat: Number.isFinite(lat) ? lat : null,
              lng: Number.isFinite(lng) ? lng : null,
              score: rankPlace(primary, secondary, true),
            };
          })
          .filter((item) => Boolean(item.primary) && (numberTokens.length === 0 || item.score > 0));
      };

      try {
        let results = [];
        let hadProviderError = false;

        if (googleMapsApiKey) {
          try {
            results = await fetchGooglePlaces();
          } catch (err) {
            if (err?.name === "AbortError") throw err;
            hadProviderError = true;
          }
        }

        if (results.length === 0) {
          try {
            results = await fetchPhoton();
            hadProviderError = false;
          } catch (err) {
            if (err?.name === "AbortError") throw err;
            hadProviderError = true;
          }
        }

        if (results.length === 0) {
          try {
            const fallback = await fetchNominatim();
            if (fallback.length > 0) {
              results = fallback;
            }
            hadProviderError = false;
          } catch (err) {
            if (err?.name === "AbortError") throw err;
            if (hadProviderError) {
              throw err;
            }
          }
        }

        if (!controller.signal.aborted) {
          setPlaceSuggestions(results.sort((a, b) => b.score - a.score));
        }
      } catch (err) {
        if (err?.name !== "AbortError" && !controller.signal.aborted) {
          setPlaceSuggestions([]);
          setPlacesError(
            "Location suggestions are temporarily unavailable. You can still type any area and click Search Bikes."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setPlacesLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [locationQuery, suggestionsOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!pickupDate) {
      setSearchError("Please pick a travel date to check bike availability.");
      return;
    }
    if (pickupDate < todayDate) {
      setSearchError("Please select today or a future date.");
      return;
    }
    setSearchError("");
    setSuggestionsOpen(false);

    const trimmedQuery = locationQuery.trim();
    const resolvedPlace = selectedPlace || (trimmedQuery ? { label: trimmedQuery, address: trimmedQuery, lat: null, lng: null } : null);

    let chosenHub = hubs[0];
    if (resolvedPlace?.lat != null && resolvedPlace?.lng != null && hubs.length > 0) {
      chosenHub = hubs.reduce((nearest, hub) => {
        if (typeof hub.lat !== "number" || typeof hub.lng !== "number") return nearest;
        const dHub = Math.hypot(hub.lat - resolvedPlace.lat, hub.lng - resolvedPlace.lng);
        const dNearest =
          typeof nearest.lat === "number" && typeof nearest.lng === "number"
            ? Math.hypot(nearest.lat - resolvedPlace.lat, nearest.lng - resolvedPlace.lng)
            : Infinity;
        return dHub < dNearest ? hub : nearest;
      }, hubs[0]);
    }

    if (chosenHub?.id) {
      booking.setSelectedHubId?.(chosenHub.id);
      booking.selectHub?.(chosenHub.id);
    }
    booking.setAreaQuery?.("");
    booking.setPickupDate?.(pickupDate);
    booking.setDurationHours?.(Number(booking.durationHours || 3));

    const params = new URLSearchParams();
    if (resolvedPlace?.label) params.set("loc", resolvedPlace.label);
    if (resolvedPlace?.lat != null && resolvedPlace?.lng != null) {
      params.set("lat", String(resolvedPlace.lat));
      params.set("lng", String(resolvedPlace.lng));
    }
    const queryStr = params.toString();
    navigate(queryStr ? `/vehicles?${queryStr}` : "/vehicles", {
      state: resolvedPlace
        ? { pickupLocation: resolvedPlace.label, selectedPlace: resolvedPlace }
        : undefined,
    });
  };

  const handleSelectRide = (vehicle) => {
    if (!isMongoObjectId(vehicle?._id)) return;
    booking.setSelectedVehicle?.(vehicle);
    if (vehicle.hubId) {
      booking.setSelectedHubId?.(vehicle.hubId);
    }
    navigate(`/vehicles/${vehicle.id}`, { state: { vehicle } });
  };

  return (
    <div className="mr-home">
      {/* 1. HERO SECTION */}
      <section className="mr-hero">
        <div className="mr-hero-media" aria-hidden="true">
          <img
            src={heroBannerImg}
            alt="Rider on a sport-touring motorcycle overlooking alpine mountains"
            onError={(e) => handleVehicleImageError(e, "Cruiser Bike", "MotoRide Fleet")}
          />
          <div className="mr-hero-soft-fade" />
        </div>

        <div className="mr-container mr-hero-inner">
          <div className="mr-hero-left">
            <span className="mr-hero-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="5.5" cy="17.5" r="3.5" />
                <circle cx="18.5" cy="17.5" r="3.5" />
                <path d="M9 17.5h6l2-7.5h3" />
                <path d="M12 10h4" />
              </svg>
              Premium Two-Wheeler Rentals
            </span>

            <h1 className="mr-hero-title">
              Rent a Bike.
              <br />
              <span>Explore More.</span>
            </h1>

            <p className="mr-hero-sub">
              Your perfect travel partner for city rides, road trips and adventures.
            </p>

            <form className="mr-search-pill" onSubmit={handleSearchSubmit} noValidate>
              <div className="mr-pill-col mr-pill-col--loc" ref={locFieldRef}>
                <span className="mr-pill-ico" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <div className="mr-pill-text">
                  <input
                    type="text"
                    aria-label="Search pickup location"
                    placeholder="Search pickup location..."
                    autoComplete="off"
                    value={locationQuery}
                    onFocus={() => {
                      if (locationQuery.trim().length >= 1) {
                        setSuggestionsOpen(true);
                      }
                    }}
                    onChange={(e) => {
                      const next = e.target.value;
                      setLocationQuery(next);
                      setSelectedPlace(null);
                      setPlacesError("");
                      if (next.trim().length >= 1) {
                        setSuggestionsOpen(true);
                      } else {
                        setSuggestionsOpen(false);
                        setPlaceSuggestions([]);
                        setPlacesLoading(false);
                      }
                    }}
                  />
                </div>

                {locationQuery && (
                  <button
                    type="button"
                    className="mr-pill-clear-btn"
                    onClick={() => {
                      setLocationQuery("");
                      setSelectedPlace(null);
                      setPlaceSuggestions([]);
                      setPlacesError("");
                      setPlacesLoading(false);
                      setSuggestionsOpen(false);
                    }}
                    title="Clear location"
                    aria-label="Clear location"
                  >
                    ×
                  </button>
                )}

                {suggestionsOpen && locationQuery.trim().length >= 1 && (
                  <div className="mr-loc-dropdown" role="listbox" aria-label="Location suggestions">
                    {placesLoading ? (
                      <div className="mr-loc-empty">Searching places...</div>
                    ) : placesError ? (
                      <div className="mr-loc-empty">{placesError}</div>
                    ) : placeSuggestions.length > 0 ? (
                      placeSuggestions.map((place) => (
                        <button
                          key={place.id}
                          type="button"
                          role="option"
                          aria-selected={selectedPlace?.label === place.label}
                          className="mr-loc-option"
                          onClick={() => {
                            setLocationQuery(place.label);
                            setSelectedPlace({
                              label: place.label,
                              address: place.address,
                              lat: place.lat,
                              lng: place.lng,
                            });
                            setSuggestionsOpen(false);
                          }}
                        >
                          <span className="mr-loc-opt-ico" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                          </span>
                          <span className="mr-loc-opt-text">
                            <strong>{place.primary}</strong>
                            {place.secondary && <small>{place.secondary}</small>}
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="mr-loc-empty">
                        No matching places found — you can still search &ldquo;{locationQuery.trim()}&rdquo;.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mr-pill-col mr-pill-col--date">
                <span className="mr-pill-ico" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </span>
                <div className="mr-pill-text">
                  <input
                    type={dateInputActive || pickupDate ? "date" : "text"}
                    placeholder="Pick Date"
                    aria-label="Pick Date"
                    min={todayDate}
                    value={pickupDate}
                    onFocus={() => setDateInputActive(true)}
                    onBlur={() => setDateInputActive(false)}
                    onChange={(e) => {
                      const next = e.target.value;
                      setPickupDate(next ? clampNotPastDate(next, todayDate) : "");
                      if (searchError) setSearchError("");
                    }}
                  />
                </div>
              </div>

              <button type="submit" className="mr-pill-search-btn">
                <span>Search Bikes</span>
                <span aria-hidden="true">→</span>
              </button>
            </form>

            {searchError && <p className="mr-search-err">{searchError}</p>}

            {/* Hero 4-Item Trust Strip */}
            <div className="mr-hero-trust-strip">
              {HERO_TRUST_ITEMS.map((item) => (
                <div key={item.label} className="mr-hero-trust-item">
                  <span className="mr-hero-trust-ico">{item.icon}</span>
                  <span
                    className={
                      item.label === "Safe & Secure Rides" ? "mr-trust-label-wrap" : undefined
                    }
                  >
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. CHOOSE YOUR RIDE (5-Card Two-Wheeler Grid) */}
      <section className="mr-section mr-section-white">
        <div className="mr-container">
          <div className="mr-sec-header">
            <div>
              <span className="mr-muted-eyebrow">Our Bikes</span>
              <h2 className="mr-dark-heading">Choose Your Ride</h2>
              <p className="mr-sec-sub">
                From sporty rides to everyday scooters, pick the right bike for your trip.
              </p>
            </div>

            <Link to="/vehicles" className="mr-view-all-btn">
              View All Bikes →
            </Link>
          </div>

          <div className="mr-rides-grid">
            {featuredBikes.length === 0 ? (
              <p className="mr-sec-sub" role={booking.vehicleCatalogStatus === "loading" ? "status" : "alert"}>
                {booking.vehicleCatalogStatus === "loading"
                  ? "Loading available backend vehicles..."
                  : booking.vehicleCatalogError || "No available backend vehicles are currently listed."}
              </p>
            ) : featuredBikes.map((vehicle) => (
              <article
                key={vehicle.id}
                className="mr-ride-card"
                onClick={() => handleSelectRide(vehicle)}
              >
                <div className="mr-ride-photo">
                  <img
                    src={vehicle.image}
                    alt={vehicle.name}
                    onError={(e) =>
                      handleVehicleImageError(e, vehicle.category, vehicle.name)
                    }
                  />
                </div>

                <div className="mr-ride-body">
                  <h3>{vehicle.name}</h3>
                  {Number.isFinite(Number(vehicle.rating)) && Number(vehicle.reviewsCount) > 0 && (
                    <p className="mr-ride-rating">
                      <span className="mr-gold" aria-hidden="true">★</span>{" "}
                      <strong>{vehicle.rating}</strong>{" "}
                      <span>({Number(vehicle.reviewsCount).toLocaleString("en-IN")} reviews)</span>
                    </p>
                  )}

                  <div className="mr-ride-foot">
                    <p className="mr-ride-price">
                      <strong>₹{Number(vehicle.dailyRate ?? 499).toLocaleString("en-IN")}</strong>
                      <span> / day</span>
                    </p>

                    <button
                      type="button"
                      aria-label={`Rent ${vehicle.name}`}
                      className="mr-circle-arrow-green"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectRide(vehicle);
                      }}
                    >
                      →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3–6A. TOUR DESTINATIONS, TRUSTED PARTNER, 3 STEPS & RIDER REVIEWS */}
      <HomeExtraSections />

      {/* 6B. PRE-FOOTER BANNER ("Ride Safe, Ride Happy!") */}
      <section className="mr-prefooter-wrap">
        <div className="mr-container">
          <div className="mr-safe-banner">
            <svg
              className="mr-safe-bg-ridge"
              viewBox="0 0 900 140"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M280,140 L450,40 L560,104 L680,18 L830,118 L900,82 L900,140 Z"
                fill="#022c22"
                fillOpacity="0.42"
              />
              <path
                d="M420,140 L585,54 L695,116 L805,46 L900,112 L900,140 Z"
                fill="#22c55e"
                fillOpacity="0.18"
              />
              <path
                d="M475,140 C545,105 605,112 668,78 C710,56 735,102 795,140"
                stroke="#86efac"
                strokeOpacity="0.35"
                strokeWidth="3"
                fill="none"
              />
            </svg>

            <div className="mr-safe-graphic" aria-hidden="true">
              <svg width="70" height="54" viewBox="0 0 80 60" fill="none">
                <path
                  d="M12 38C12 20 26 8 44 8C60 8 70 19 72 34L12 38Z"
                  fill="#ffffff"
                  fillOpacity="0.18"
                  stroke="#dcfce7"
                  strokeWidth="2.5"
                />
                <path d="M26 16C34 14 44 16 52 22" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
                <path d="M16 38C22 46 34 50 48 48" stroke="#bbf7d0" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </div>

            <div className="mr-safe-copy">
              <h2>Ride Safe, Ride Happy!</h2>
              <p>Get a free helmet with every rental.</p>
            </div>

            <Link to="/vehicles" className="mr-safe-cta">
              Book Now →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
