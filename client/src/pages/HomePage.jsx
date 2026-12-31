/**
 * MotoRide HomePage — White + Green (#16A34A) Two-Wheeler Rental Landing Page
 * Structure:
 * 1. Hero ("Rent a Bike. Explore More."), curved green road visual, location + date search pill & 4 trust items
 * 2. Choose Your Ride (5-card two-wheeler grid)
 * 3–6A. Complementary sections via HomeExtraSections (Tour Destinations, Trusted Partner, 3 Simple Steps, Rider Reviews)
 * 6B. Pre-Footer "Ride Safe, Ride Happy!" green banner
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HUB_LOCATIONS, useBooking } from "../context/BookingContext";
import { clampNotPastDate, getTodayLocalDateStr } from "../utils/dateUtils";
import { handleVehicleImageError } from "../utils/imageFallback";
import {
  getCachedPlaces,
  getInstantLocationMatches,
  searchLocations,
} from "../utils/locationSearch";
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

function renderHighlightedPlace(text, query) {
  const source = String(text || "");
  const q = String(query || "").trim();
  if (!q) return source;
  const idx = source.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return source;
  return (
    <>
      {source.slice(0, idx)}
      <strong className="mr-loc-match">{source.slice(idx, idx + q.length)}</strong>
      {source.slice(idx + q.length)}
    </>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const booking = useBooking() || {};

  const hubs =
    Array.isArray(booking.hubs) && booking.hubs.length > 0 ? booking.hubs : HUB_LOCATIONS;
  const featuredBikes = (Array.isArray(booking.vehicles) ? booking.vehicles : [])
    .filter((vehicle) => vehicle && vehicle.available !== false && !vehicle.retired)
    .slice(0, 5);

  const baseOffers = [
    {
      id: "offer-ny2027",
      badge: "NEW YEAR 2027",
      discount: "Flat ₹100 OFF",
      title: "on New Year rides",
      code: "NY2027",
      to: "/vehicles",
      toneClass: "is-mint-1",
    },
    {
      id: "offer-ride10",
      badge: "COMBO SAVER",
      discount: "10% OFF",
      title: "on rental + helmets",
      code: "RIDE10",
      to: "/vehicles",
      toneClass: "is-mint-2",
    },
    {
      id: "offer-first50",
      badge: "FIRST RIDE",
      discount: "Flat ₹50 OFF",
      title: "on your first city ride",
      code: "FIRST50",
      to: "/vehicles",
      toneClass: "is-mint-3",
    },
  ];

  const activeCouponMap = new Map(
    (Array.isArray(booking.coupons) ? booking.coupons : [])
      .filter((c) => c && c.active !== false && c.code)
      .map((c) => [String(c.code).toUpperCase(), c])
  );

  const premiumOffers = baseOffers.map((item) => {
    const live = activeCouponMap.get(item.code);
    if (!live) return item;
    const discountText =
      live.discountType === "flat"
        ? `Flat ₹${live.value} OFF`
        : `${live.value}% OFF`;
    return {
      ...item,
      discount: discountText,
      title: live.description?.trim() || item.title,
    };
  });

  const [copiedCode, setCopiedCode] = useState("");
  const offersTrackRef = useRef(null);
  const dragStateRef = useRef({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const [carouselUi, setCarouselUi] = useState({
    activeIndex: 0,
    totalDots: 3,
    canPrev: false,
    canNext: false,
  });

  const syncCarouselUi = useCallback(() => {
    const el = offersTrackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const firstCard = el.querySelector(".mr-offer-card");
    const step = firstCard ? firstCard.getBoundingClientRect().width + 16 : el.clientWidth;
    const visibleCount = Math.max(1, Math.round(el.clientWidth / Math.max(1, step)));
    const totalCards = premiumOffers.length;
    const totalDots = Math.max(1, totalCards - visibleCount + 1);
    const rawIndex = step > 0 ? Math.round(el.scrollLeft / step) : 0;
    const activeIndex = Math.max(0, Math.min(totalDots - 1, rawIndex));

    setCarouselUi({
      activeIndex,
      totalDots,
      canPrev: el.scrollLeft > 4,
      canNext: maxScroll - el.scrollLeft > 4,
    });
  }, [premiumOffers.length]);

  useEffect(() => {
    syncCarouselUi();
    window.addEventListener("resize", syncCarouselUi);
    return () => window.removeEventListener("resize", syncCarouselUi);
  }, [syncCarouselUi]);

  const scrollOffersBy = (direction) => {
    const el = offersTrackRef.current;
    if (!el) return;
    const firstCard = el.querySelector(".mr-offer-card");
    const step = firstCard ? firstCard.getBoundingClientRect().width + 16 : el.clientWidth;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const scrollOfferToIndex = (idx) => {
    const el = offersTrackRef.current;
    if (!el) return;
    const firstCard = el.querySelector(".mr-offer-card");
    const step = firstCard ? firstCard.getBoundingClientRect().width + 16 : el.clientWidth;
    el.scrollTo({ left: idx * step, behavior: "smooth" });
  };

  const handleOffersPointerDown = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (e.target.closest("button, a")) return;
    const el = offersTrackRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleOffersPointerMove = (e) => {
    const state = dragStateRef.current;
    const el = offersTrackRef.current;
    if (!state.active || !el) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 4) state.moved = true;
    el.scrollLeft = state.startScrollLeft - dx;
  };

  const handleOffersPointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleCopyCode = (code, event) => {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (!code) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? "" : prev));
    }, 1800);
  };

  const todayDate = getTodayLocalDateStr();
  const [locationQuery, setLocationQuery] = useState("");
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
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
    if (!suggestionsOpen || q.length < 2) {
      return undefined;
    }

    const cached = getCachedPlaces(q);
    if (cached) {
      return undefined;
    }

    const instantMatches = getInstantLocationMatches(q, hubs);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPlacesError("");
      try {
        const results = await searchLocations({
          query: q,
          hubs,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          if (results.length > 0) {
            setPlaceSuggestions(results);
          } else if (instantMatches.length > 0) {
            setPlaceSuggestions(instantMatches);
          } else {
            setPlaceSuggestions([]);
          }
        }
      } catch (err) {
        if (!controller.signal.aborted && err?.name !== "AbortError") {
          if (instantMatches.length > 0) {
            setPlaceSuggestions(instantMatches);
          } else {
            setPlaceSuggestions([]);
            setPlacesError(
              "No places found right now — try again or search any city directly."
            );
          }
        }
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [locationQuery, suggestionsOpen, hubs]);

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
    const qLower = trimmedQuery.toLowerCase();

    const findMatchingHub = (queryText) => {
      if (!queryText || hubs.length === 0) return null;
      const directMatch = hubs.find((hub) => {
        const hay = `${hub.name || ""} ${hub.address || ""} ${hub.city || ""}`.toLowerCase();
        return hay.includes(queryText);
      });
      if (directMatch) return directMatch;

      const tokens = queryText.split(/\s+/).filter((t) => t.length >= 3);
      if (tokens.length === 0) return null;
      return (
        hubs.find((hub) => {
          const hay = `${hub.name || ""} ${hub.address || ""} ${hub.city || ""}`.toLowerCase();
          return tokens.some((tok) => hay.includes(tok));
        }) || null
      );
    };

    const matchedSuggestion =
      !selectedPlace && trimmedQuery
        ? placeSuggestions.find((p) => p.label?.toLowerCase() === qLower) || placeSuggestions[0] || null
        : null;

    const resolvedPlace =
      selectedPlace ||
      matchedSuggestion ||
      (trimmedQuery ? { label: trimmedQuery, address: trimmedQuery, lat: null, lng: null } : null);

    let chosenHub = null;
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
    } else if (trimmedQuery) {
      chosenHub = findMatchingHub(qLower);
    }

    if (chosenHub?.id) {
      booking.setSelectedHubId?.(chosenHub.id);
      booking.selectHub?.(chosenHub.id);
      booking.setAreaQuery?.("");
    } else if (trimmedQuery) {
      booking.setSelectedHubId?.("all");
      booking.setAreaQuery?.(trimmedQuery);
    } else {
      booking.setSelectedHubId?.("all");
      booking.setAreaQuery?.("");
    }

    booking.setPickupDate?.(pickupDate);
    booking.setDurationHours?.(Number(booking.durationHours || 3));

    const params = new URLSearchParams();
    if (resolvedPlace?.label) params.set("loc", resolvedPlace.label);
    if (chosenHub?.id) params.set("hub", chosenHub.id);
    if (pickupDate) params.set("date", pickupDate);
    if (resolvedPlace?.lat != null && resolvedPlace?.lng != null) {
      params.set("lat", String(resolvedPlace.lat));
      params.set("lng", String(resolvedPlace.lng));
    }
    const queryStr = params.toString();
    navigate(queryStr ? `/vehicles?${queryStr}` : "/vehicles", {
      state:
        resolvedPlace || chosenHub
          ? {
              pickupLocation: resolvedPlace?.label || chosenHub?.name || "",
              selectedPlace: resolvedPlace,
              hubId: chosenHub?.id || "",
            }
          : undefined,
    });
  };

  const handleSelectRide = (vehicle) => {
    if (!vehicle?.id && !vehicle?._id) return;
    booking.setSelectedVehicle?.(vehicle);
    if (vehicle.hubId) {
      booking.setSelectedHubId?.(vehicle.hubId);
    }
    navigate(`/vehicles/${vehicle.id || vehicle._id}`, { state: { vehicle } });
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
                      const q = locationQuery.trim();
                      if (q.length >= 2) {
                        const cached = getCachedPlaces(q);
                        const instant = cached || getInstantLocationMatches(q, hubs);
                        if (instant.length > 0) {
                          setPlaceSuggestions(instant);
                        }
                        setSuggestionsOpen(true);
                      }
                    }}
                    onChange={(e) => {
                      const next = e.target.value;
                      const trimmed = next.trim();
                      setLocationQuery(next);
                      setSelectedPlace(null);
                      setPlacesError("");
                      if (trimmed.length >= 2) {
                        const cached = getCachedPlaces(trimmed);
                        if (cached) {
                          setPlaceSuggestions(cached);
                        } else {
                          const instant = getInstantLocationMatches(trimmed, hubs);
                          if (instant.length > 0) {
                            setPlaceSuggestions(instant);
                          }
                        }
                        setSuggestionsOpen(true);
                      } else {
                        setSuggestionsOpen(false);
                        setPlaceSuggestions([]);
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
                      setSuggestionsOpen(false);
                    }}
                    title="Clear location"
                    aria-label="Clear location"
                  >
                    ×
                  </button>
                )}

                {suggestionsOpen &&
                  locationQuery.trim().length >= 2 &&
                  (placeSuggestions.length > 0 || Boolean(placesError)) && (
                  <div className="mr-loc-dropdown" role="listbox" aria-label="Location suggestions">
                    {placesError ? (
                      <div className="mr-loc-empty">{placesError}</div>
                    ) : (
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
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                          </span>
                          <span className="mr-loc-opt-text">
                            <span className="mr-loc-opt-primary">
                              {renderHighlightedPlace(place.primary, locationQuery)}
                            </span>
                            {place.secondary && (
                              <span className="mr-loc-opt-secondary">{place.secondary}</span>
                            )}
                          </span>
                        </button>
                      ))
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

      {/* 1B. PREMIUM HORIZONTAL OFFER CARDS CAROUSEL */}
      <section className="mr-offers-strip" aria-label="Special Offers">
        <div className="mr-container">
          <div className="mr-offers-carousel-shell">
            <button
              type="button"
              className="mr-offers-nav-btn"
              onClick={() => scrollOffersBy(-1)}
              disabled={!carouselUi.canPrev}
              aria-label="Previous offer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            <div className="mr-offers-viewport">
              <div
                ref={offersTrackRef}
                className="mr-offers-track"
                onScroll={syncCarouselUi}
                onPointerDown={handleOffersPointerDown}
                onPointerMove={handleOffersPointerMove}
                onPointerUp={handleOffersPointerUp}
                onPointerCancel={handleOffersPointerUp}
                onPointerLeave={handleOffersPointerUp}
              >
                {premiumOffers.map((offer, idx) => {
                  const gradientClass = ["is-grad-1", "is-grad-2", "is-grad-3", "is-grad-4"][idx % 4];
                  return (
                  <article
                    key={offer.id}
                    className={`mr-offer-card ${gradientClass}`}
                  >
                    <div className="mr-offer-top">
                      <span className="mr-offer-badge">{offer.badge}</span>
                      <span className="mr-offer-ico" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="9" cy="9" r="2" />
                          <circle cx="15" cy="15" r="2" />
                          <line x1="16" y1="8" x2="8" y2="16" />
                        </svg>
                      </span>
                    </div>

                    <div className="mr-offer-body">
                      <div className="mr-offer-discount">{offer.discount}</div>
                      <p className="mr-offer-title">{offer.title}</p>
                    </div>

                    <div className="mr-offer-foot">
                      <button
                        type="button"
                        onClick={(e) => handleCopyCode(offer.code, e)}
                        className={`mr-offer-code-pill${copiedCode === offer.code ? " is-copied" : ""}`}
                        title={`Copy coupon code ${offer.code}`}
                      >
                        <span>{copiedCode === offer.code ? "Copied!" : offer.code}</span>
                        {copiedCode === offer.code ? (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        )}
                      </button>
                      <Link
                        to={offer.to}
                        className="mr-offer-cta"
                        onClick={() => booking.setCouponCode?.(offer.code)}
                      >
                        <span>View Deal</span>
                        <span className="mr-offer-cta-arrow" aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </article>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              className="mr-offers-nav-btn"
              onClick={() => scrollOffersBy(1)}
              disabled={!carouselUi.canNext}
              aria-label="Next offer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          {carouselUi.totalDots > 1 && (
            <div className="mr-offers-dots" role="tablist" aria-label="Offers pagination">
              {Array.from({ length: carouselUi.totalDots }).map((_, idx) => (
                <button
                  key={`offer-dot-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={carouselUi.activeIndex === idx}
                  aria-label={`Go to offer slide ${idx + 1}`}
                  onClick={() => scrollOfferToIndex(idx)}
                  className={`mr-offers-dot${carouselUi.activeIndex === idx ? " is-active" : ""}`}
                />
              ))}
            </div>
          )}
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
            {booking.vehicleCatalogStatus === "loading" && featuredBikes.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <article key={`ride-skel-${idx}`} className="mr-ride-card is-skeleton" aria-hidden="true">
                  <div className="mr-ride-photo mr-skel-box" />
                  <div className="mr-ride-body">
                    <div className="mr-skel-line is-title" />
                    <div className="mr-skel-line is-sub" />
                    <div className="mr-ride-foot" style={{ marginTop: "auto" }}>
                      <div className="mr-skel-line is-price" />
                      <div className="mr-skel-circle" />
                    </div>
                  </div>
                </article>
              ))
            ) : featuredBikes.length === 0 ? (
              <p className="mr-sec-sub">
                No vehicles are currently available. Please check back shortly.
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
