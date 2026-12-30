/**
 * Booking, hub discovery, geolocation, time-window availability, pricing,
 * ride lifecycle (pre/post-ride photos, extensions, late fees, final bill),
 * cancellation refund, deposit status, notifications, and invoice state provider.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MOCK_VEHICLES } from "../data/mockVehicles";
import { API_ROOT } from "../utils/apiBase";
import { isMongoObjectId } from "../utils/vehicleIds";
import { clampNotPastDate, getTodayLocalDateStr } from "../utils/dateUtils";
import {
  calculateBookingPricing,
  calculateExtensionPricing,
  calculateFinalRideBill,
  calculateLateReturnFee,
} from "../utils/pricing";

const BookingContext = createContext(null);
const VEHICLE_STATUSES = new Set(["available", "booked", "in_transit", "maintenance", "retired"]);
const VEHICLE_CACHE_KEY = "motoride_vehicle_catalog_cache_v1";
const HUBS_CACHE_KEY = "motoride_hubs_cache_v1";

function loadCachedVehicles() {
  try {
    const raw = localStorage.getItem(VEHICLE_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedVehicles(list) {
  if (!Array.isArray(list) || list.length === 0) return;
  try {
    localStorage.setItem(VEHICLE_CACHE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export const HUB_LOCATIONS = [
  {
    id: "HUB-01",
    name: "Sector 17 Plaza Hub",
    area: "Sector 17",
    address: "SCO 42, Sector 17-E Plaza, Chandigarh",
    distanceKm: 1.4,
    lat: 30.7415,
    lng: 76.7834,
    mapX: 28,
    mapY: 32,
  },
  {
    id: "HUB-02",
    name: "Elante Mall Mobility Hub",
    area: "Industrial Area Phase 1",
    address: "Gate 2 Parking Bay, Elante Mall, Chandigarh",
    distanceKm: 4.8,
    lat: 30.7055,
    lng: 76.8013,
    mapX: 48,
    mapY: 66,
  },
  {
    id: "HUB-03",
    name: "IT Park Express Stand",
    area: "Rajiv Gandhi Chandigarh Tech Park",
    address: "Tower B Mobility Zone, IT Park, Chandigarh",
    distanceKm: 7.2,
    lat: 30.7289,
    lng: 76.8433,
    mapX: 78,
    mapY: 38,
  },
  {
    id: "HUB-04",
    name: "Railway Station Pickup Point",
    area: "Sector 22",
    address: "Near Platform 1 Exit, Chandigarh Railway Hub",
    distanceKm: 3.1,
    lat: 30.7024,
    lng: 76.8211,
    mapX: 64,
    mapY: 72,
  },
];

function normalizeBackendVehicle(vehicle) {
  const hubRaw = String(vehicle.hub || vehicle.hubName || "").trim();
  const hubLower = hubRaw.toLowerCase();
  const matchingHub =
    HUB_LOCATIONS.find(
      (hub) =>
        (vehicle.hubId && hub.id === vehicle.hubId) ||
        hub.id.toLowerCase() === hubLower ||
        hub.name.toLowerCase() === hubLower
    ) ||
    HUB_LOCATIONS.find(
      (hub) =>
        hubLower &&
        (hubLower.includes(hub.area.toLowerCase()) ||
          hub.name.toLowerCase().includes(hubLower))
    );
  const hubName = matchingHub?.name || hubRaw;
  const pricing = vehicle.pricing || {};
  const status = vehicle.status;
  const id = String(vehicle._id || "");
  const tieredRates = { ...(vehicle.tieredRates || {}) };
  const slot3hRate = Number(pricing.slot3h);
  if (Number.isFinite(slot3hRate) && slot3hRate > 0) {
    tieredRates[3] = slot3hRate;
  }

  return {
    ...vehicle,
    _id: id,
    id,
    hubId: matchingHub?.id || vehicle.hubId || "",
    hubName,
    hourlyRate: Number(pricing.hourly ?? vehicle.hourlyRate ?? 0),
    dailyRate: Number(pricing.daily ?? vehicle.dailyRate ?? 0),
    securityDeposit: Number(
      pricing.securityDeposit ?? vehicle.securityDeposit ?? 0
    ),
    lateFeePerHour: Number(
      pricing.lateFeePerHour ?? vehicle.lateFeePerHour ?? 0
    ),
    tieredRates,
    image:
      (Array.isArray(vehicle.images) && vehicle.images[0]) ||
      vehicle.image ||
      "",
    available: status === "available",
    maintenance: status === "maintenance",
    retired: status === "retired",
  };
}

function toIsoSlot(dateStr, timeStr, addHours = 0) {
  const safeDate = dateStr || getTodayLocalDateStr();
  const safeTime = timeStr || "10:00";
  const base = new Date(`${safeDate}T${safeTime}:00`);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date(`${getTodayLocalDateStr()}T10:00:00`);
    fallback.setHours(fallback.getHours() + addHours);
    return fallback.toISOString();
  }
  base.setHours(base.getHours() + addHours);
  return base.toISOString();
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function makeSamplePhotoDataUrl(label, bg = "#0f766e") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" fill="${bg}"/><rect x="16" y="16" width="288" height="148" rx="10" fill="none" stroke="#ffffff" stroke-opacity="0.6" stroke-width="2"/><text x="160" y="84" fill="#ffffff" font-family="Arial, sans-serif" font-size="16" font-weight="700" text-anchor="middle">${label}</text><text x="160" y="110" fill="#e2e8f0" font-family="Arial, sans-serif" font-size="12" text-anchor="middle">Verified Hub Inspection Photo</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const INITIAL_RIDES = [
  {
    id: "BKG-9001",
    vehicle: MOCK_VEHICLES[1] || MOCK_VEHICLES[0],
    hubId: "HUB-02",
    hubName: "Elante Mall Mobility Hub",
    area: "Industrial Area Phase 1",
    distanceKm: 4.8,
    pickupDate: "2026-12-02",
    pickupTime: "10:00",
    startTimeIso: toIsoSlot("2026-12-02", "10:00", 0),
    endTimeIso: toIsoSlot("2026-12-02", "10:00", 3),
    durationHours: 3,
    extensionHours: 0,
    extensionCharges: 0,
    helmetCount: 1,
    totalPaid: 1747,
    securityDeposit: 1500,
    depositStatus: "Held",
    status: "Confirmed",
    remainingSeconds: 3 * 3600,
    overdueMinutes: 0,
    lateFee: 0,
    damageDeduction: 0,
    createdAt: "2026-12-02 09:30 AM",
    refundAmount: 0,
    preRidePhotos: [],
    postRidePhotos: [],
    returnHubId: "HUB-02",
    returnHubName: "Elante Mall Mobility Hub",
    finalBill: null,
  },
  {
    id: "BKG-9002",
    vehicle: MOCK_VEHICLES[2] || MOCK_VEHICLES[0],
    hubId: "HUB-04",
    hubName: "Railway Station Pickup Point",
    area: "Sector 22",
    distanceKm: 3.1,
    pickupDate: "2026-12-02",
    pickupTime: "09:00",
    startTimeIso: toIsoSlot("2026-12-02", "09:00", 0),
    endTimeIso: toIsoSlot("2026-12-02", "09:00", 3),
    durationHours: 3,
    extensionHours: 0,
    extensionCharges: 0,
    helmetCount: 1,
    totalPaid: 1765,
    securityDeposit: 1500,
    depositStatus: "Held",
    status: "Active",
    remainingSeconds: 18 * 60,
    overdueMinutes: 0,
    lateFee: 0,
    damageDeduction: 0,
    createdAt: "2026-12-02 08:45 AM",
    refundAmount: 0,
    preRidePhotos: [
      {
        id: "photo-seed-1",
        name: "pulsar-handover-front.svg",
        dataUrl: makeSamplePhotoDataUrl("Pre-Ride Front View", "#16a34a"),
        uploadedAt: "08:55 AM",
      },
    ],
    postRidePhotos: [],
    returnHubId: "HUB-04",
    returnHubName: "Railway Station Pickup Point",
    finalBill: null,
  },
  {
    id: "BKG-9003",
    vehicle: MOCK_VEHICLES[2] || MOCK_VEHICLES[0],
    hubId: "HUB-04",
    hubName: "Railway Station Pickup Point",
    area: "Sector 22",
    distanceKm: 3.1,
    pickupDate: "2026-12-02",
    pickupTime: "13:00",
    startTimeIso: toIsoSlot("2026-12-02", "13:00", 0),
    endTimeIso: toIsoSlot("2026-12-02", "13:00", 2),
    durationHours: 2,
    extensionHours: 0,
    extensionCharges: 0,
    helmetCount: 1,
    totalPaid: 1702,
    securityDeposit: 1500,
    depositStatus: "Held",
    status: "Confirmed",
    remainingSeconds: 2 * 3600,
    overdueMinutes: 0,
    lateFee: 0,
    damageDeduction: 0,
    createdAt: "2026-12-02 08:50 AM",
    refundAmount: 0,
    preRidePhotos: [],
    postRidePhotos: [],
    returnHubId: "HUB-04",
    returnHubName: "Railway Station Pickup Point",
    finalBill: null,
  },
];

const INITIAL_NOTIFICATIONS = [
  {
    id: "NTF-INIT-1",
    dedupeKey: "confirm-BKG-9001",
    type: "confirmation",
    code: "NTF-01",
    title: "Booking & Payment Confirmed",
    message: "Booking BKG-9001 for TVS Jupiter 125 (3h) at Elante Mall Mobility Hub is confirmed. Paid ₹1,747.",
    rideId: "BKG-9001",
    timestamp: "09:30 AM",
    read: false,
  },
  {
    id: "NTF-INIT-2",
    dedupeKey: "pickup-BKG-9001",
    type: "pickup_reminder",
    code: "NTF-02",
    title: "Pickup Reminder (30 mins)",
    message: "Your pickup for BKG-9001 starts in 30 mins at Elante Mall Mobility Hub. Upload a pre-ride condition photo to unlock.",
    rideId: "BKG-9001",
    timestamp: "09:35 AM",
    read: false,
  },
];

const INITIAL_COUPONS = [
  {
    code: "NY2027",
    discountType: "flat",
    value: 100,
    maxDiscount: 100,
    active: true,
    description: "Flat Rs. 100 off New Year rides",
  },
  {
    code: "RIDE10",
    discountType: "percent",
    value: 10,
    maxDiscount: 500,
    active: true,
    description: "10% off rental + helmets",
  },
  {
    code: "FIRST50",
    discountType: "flat",
    value: 50,
    maxDiscount: 50,
    active: true,
    description: "Flat Rs. 50 off",
  },
];

const INITIAL_SUPPORT_TICKETS = [
  {
    id: "TKT-301",
    rideId: "BKG-9002",
    customerName: "Priya Nair",
    category: "Deposit & Late Fee Dispute",
    subject: "Clarification on 15-min grace period",
    description: "Returned vehicle at Railway Station hub; requesting verification of return timestamp.",
    status: "Open",
    resolutionNote: "",
    refundAdjustment: 0,
    createdAt: "2026-12-02 09:45 AM",
  },
  {
    id: "TKT-302",
    rideId: "BKG-9001",
    customerName: "Aarav Sharma",
    category: "Handover & Helmet",
    subject: "Requesting extra pillion helmet at hub",
    description: "Added 1 helmet in checkout, need confirmation of M-size availability at Sector 17 / Elante.",
    status: "In Review",
    resolutionNote: "Assigned to Fleet Manager at Elante Mall Mobility Hub.",
    refundAdjustment: 0,
    createdAt: "2026-12-02 09:50 AM",
  },
];

const INITIAL_AUDIT_LOGS = [
  {
    id: "AUD-101",
    timestamp: "09:15 AM",
    actorRole: "fleet",
    action: "SET_MAINTENANCE",
    targetId: "veh-105",
    details: "Ather 450X placed under scheduled brake & battery check.",
  },
  {
    id: "AUD-102",
    timestamp: "09:30 AM",
    actorRole: "admin",
    action: "BOOKING_CONFIRMED",
    targetId: "BKG-9001",
    details: "Confirmed TVS Jupiter 125 (3h) for ₹1,747 with ₹1,000 held deposit.",
  },
];

export function BookingProvider({ children }) {
  const [vehicles, setVehicles] = useState([]);
  const [vehicleCatalogStatus, setVehicleCatalogStatus] = useState("loading");
  const [vehicleCatalogError, setVehicleCatalogError] = useState("");
  const [liveHubs, setLiveHubs] = useState(() => {
    try {
      const raw = localStorage.getItem(HUBS_CACHE_KEY);
      if (!raw) return HUB_LOCATIONS;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : HUB_LOCATIONS;
    } catch {
      return HUB_LOCATIONS;
    }
  });
  const [hubsLoading, setHubsLoading] = useState(false);
  const inFlightHubsRef = useRef(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedHubId, setSelectedHubId] = useState("all");
  const [areaQuery, setAreaQuery] = useState("");
  const [maxDistanceKm, setMaxDistanceKm] = useState(10);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedFuelType, setSelectedFuelType] = useState("All");
  const [pickupDate, setPickupDateState] = useState(() => getTodayLocalDateStr());
  const setPickupDate = useCallback((nextDate) => {
    setPickupDateState(nextDate ? clampNotPastDate(nextDate, getTodayLocalDateStr()) : "");
  }, []);
  const [pickupTime, setPickupTime] = useState("10:00");
  const [durationHours, setDurationHours] = useState(3);
  const [helmetCount, setHelmetCount] = useState(1);
  const [couponCode, setCouponCode] = useState("");
  const [coupons, setCoupons] = useState(INITIAL_COUPONS);
  const [rides, setRides] = useState(INITIAL_RIDES);
  const [activeInvoiceRide, setActiveInvoiceRide] = useState(null);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [supportTickets, setSupportTickets] = useState(INITIAL_SUPPORT_TICKETS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);

  const [userLocation, setUserLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState({
    loading: false,
    error: "",
    source: "default",
  });

  const [holdSecondsLeft, setHoldSecondsLeft] = useState(600);
  const [isHoldingSlot, setIsHoldingSlot] = useState(true);

  const loadVehicles = useCallback(async (signal, filters = {}) => {
    const maxAttempts = 3;
    const perAttemptTimeoutMs = 6000;
    const params = new URLSearchParams();
    if (filters.hub && filters.hub !== "All") params.set("hub", filters.hub);
    if (filters.category && filters.category !== "All") params.set("category", filters.category);
    if (filters.fuelType && filters.fuelType !== "All") params.set("fuelType", filters.fuelType);
    if (filters.status && filters.status !== "All") params.set("status", filters.status);
    const queryStr = params.toString();
    const hasFilters = Boolean(queryStr);

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (signal?.aborted) return;
      const attemptController = new AbortController();
      const onParentAbort = () => attemptController.abort();
      if (signal) {
        signal.addEventListener("abort", onParentAbort, { once: true });
      }
      const timeoutId = setTimeout(() => attemptController.abort(), perAttemptTimeoutMs);

      try {
        const response = await fetch(`${API_ROOT}/vehicles${queryStr ? `?${queryStr}` : ""}`, {
          signal: attemptController.signal,
        });
        if (!response.ok) {
          throw new Error(`Vehicle request failed (HTTP ${response.status})`);
        }

        const data = await response.json();
        if (!Array.isArray(data?.vehicles)) {
          throw new Error("Vehicle response did not contain a vehicles list");
        }

        const backendVehicles = data.vehicles
          .filter((vehicle) => {
            const hourly = Number(vehicle?.pricing?.hourly);
            const daily = Number(vehicle?.pricing?.daily);
            const deposit = Number(vehicle?.pricing?.securityDeposit);
            return (
              isMongoObjectId(vehicle?._id) &&
              String(vehicle?.name || "").trim() &&
              String(vehicle?.hub || "").trim() &&
              VEHICLE_STATUSES.has(vehicle?.status) &&
              Number.isFinite(hourly) &&
              hourly > 0 &&
              Number.isFinite(daily) &&
              daily > 0 &&
              Number.isFinite(deposit) &&
              deposit >= 0
            );
          })
          .map(normalizeBackendVehicle);

        if (backendVehicles.length > 0 || hasFilters) {
          if (!hasFilters && backendVehicles.length > 0) {
            saveCachedVehicles(backendVehicles);
          }
          setVehicles(backendVehicles);
          setVehicleCatalogStatus("ready");
          setVehicleCatalogError("");
          return;
        }
        break;
      } catch {
        if (signal?.aborted) return;
        if (attempt < maxAttempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
      } finally {
        clearTimeout(timeoutId);
        if (signal) {
          signal.removeEventListener("abort", onParentAbort);
        }
      }
    }

    if (signal?.aborted) return;
    const cached = loadCachedVehicles();
    const fallbackList =
      cached.length > 0
        ? cached
        : MOCK_VEHICLES.map((item) =>
            normalizeBackendVehicle({
              ...item,
              _id: item._id || item.id,
              hub: item.hub || item.hubName || "Sector 17 Plaza Hub",
              status: item.maintenance ? "maintenance" : item.available === false ? "booked" : "available",
              pricing: {
                hourly: item.hourlyRate || 49,
                daily: item.dailyRate || 499,
                securityDeposit: item.securityDeposit ?? 1000,
                lateFeePerHour: item.lateFeePerHour ?? 75,
              },
            })
          );
    setVehicles(fallbackList);
    setVehicleCatalogStatus("ready");
    setVehicleCatalogError(
      cached.length > 0
        ? "Live backend catalog unreachable; showing cached vehicles (checkout requires live backend)."
        : "Live backend catalog unreachable; showing preview vehicles (checkout disabled)."
    );
  }, []);

  const loadHubs = useCallback(async (signal) => {
    if (inFlightHubsRef.current) return inFlightHubsRef.current;
    const promise = (async () => {
      setHubsLoading(true);
      const controller = new AbortController();
      const onParentAbort = () => controller.abort();
      if (signal) {
        signal.addEventListener("abort", onParentAbort, { once: true });
      }
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(`${API_ROOT}/vehicles/hubs`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = await response.json().catch(() => null);
        if (Array.isArray(data?.hubs) && data.hubs.length > 0) {
          setLiveHubs(data.hubs);
          try {
            localStorage.setItem(HUBS_CACHE_KEY, JSON.stringify(data.hubs));
          } catch {
            // Ignore storage quota errors
          }
        }
      } catch {
        // Keep cached or default HUB_LOCATIONS fallback silently
      } finally {
        clearTimeout(timeoutId);
        if (signal) {
          signal.removeEventListener("abort", onParentAbort);
        }
        setHubsLoading(false);
        inFlightHubsRef.current = null;
      }
    })();
    inFlightHubsRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadVehicles(controller.signal);
    loadHubs(controller.signal);
    return () => controller.abort();
  }, [loadVehicles, loadHubs]);

  const refreshVehicles = useCallback(
    (filters, signal) => loadVehicles(signal, filters),
    [loadVehicles]
  );
  const refreshHubs = useCallback((signal) => loadHubs(signal), [loadHubs]);

  useEffect(() => {
    if (!isHoldingSlot) return undefined;
    const timer = setInterval(() => {
      setHoldSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsHoldingSlot(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isHoldingSlot]);

  const startSlotHold = useCallback(() => {
    setHoldSecondsLeft(600);
    setIsHoldingSlot(true);
  }, []);

  const pushNotification = useCallback((notif) => {
    setNotifications((prev) => {
      if (notif.dedupeKey && prev.some((item) => item.dedupeKey === notif.dedupeKey)) {
        return prev;
      }
      const next = {
        id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        read: false,
        ...notif,
      };
      return [next, ...prev];
    });
  }, []);

  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Compute hub distances relative to detected GPS location when available
  const hubs = useMemo(() => {
    const baseHubs = Array.isArray(liveHubs) && liveHubs.length > 0 ? liveHubs : HUB_LOCATIONS;
    if (!userLocation) {
      return baseHubs;
    }

    const rawDistances = baseHubs.map((hub) => ({
      hub,
      km: haversineKm(userLocation.lat, userLocation.lng, hub.lat, hub.lng),
    }));
    const minRaw = Math.min(...rawDistances.map((d) => d.km));
    const useRelativeDemoScale = minRaw > 50;

    return rawDistances
      .map(({ hub, km }, idx) => {
        const computedKm = useRelativeDemoScale
          ? Number((0.8 + idx * 1.35 + ((km % 10) * 0.15)).toFixed(1))
          : Number(km.toFixed(1));
        return {
          ...hub,
          distanceKm: computedKm,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [liveHubs, userLocation]);

  const detectUserLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus({
        loading: false,
        error: "Browser geolocation unavailable. Use manual area/hub search.",
        source: "manual",
      });
      return;
    }

    setLocationStatus({ loading: true, error: "", source: "gps" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setUserLocation({ lat, lng, label: `GPS (${lat}, ${lng})` });
        setLocationStatus({ loading: false, error: "", source: "gps" });
        setAreaQuery("");
      },
      (err) => {
        const reason =
          err?.code === 1
            ? "Location permission denied. Use manual area/hub search below."
            : "Could not detect GPS location. Use manual area/hub search below.";
        setLocationStatus({ loading: false, error: reason, source: "manual" });
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  }, []);

  const clearUserLocation = useCallback(() => {
    setUserLocation(null);
    setLocationStatus({ loading: false, error: "", source: "default" });
  }, []);

  const selectedHub = useMemo(
    () =>
      selectedHubId && selectedHubId !== "all"
        ? hubs.find((h) => h.id === selectedHubId) || null
        : null,
    [hubs, selectedHubId]
  );

  const filteredHubs = useMemo(() => {
    const q = areaQuery.trim().toLowerCase();
    return hubs.filter((hub) => {
      const matchesArea =
        !q ||
        hub.name.toLowerCase().includes(q) ||
        hub.area.toLowerCase().includes(q) ||
        (hub.address && hub.address.toLowerCase().includes(q));
      const matchesDistance = hub.distanceKm <= Number(maxDistanceKm || 10);
      return matchesArea && matchesDistance;
    });
  }, [hubs, areaQuery, maxDistanceKm]);

  const checkVehicleAvailability = useCallback(
    (
      vehicle,
      slotDate = pickupDate,
      slotTime = pickupTime,
      slotHours = durationHours,
      excludeRideId = null,
      customStartIso = null
    ) => {
      if (!vehicle) {
        return { available: false, reason: "Vehicle not found" };
      }
      if (vehicle.retired) {
        return { available: false, reason: "Retired from Fleet" };
      }
      if (vehicle.maintenance) {
        return { available: false, reason: "Under Maintenance (BR-05)" };
      }
      if (vehicle.available === false) {
        return { available: false, reason: "Marked Unavailable by Fleet" };
      }

      const startIso = customStartIso || toIsoSlot(slotDate, slotTime, 0);
      const startMs = new Date(startIso).getTime();
      const endMs = startMs + Math.max(1, Number(slotHours) || 1) * 3600 * 1000;

      const conflict = rides.find((r) => {
        if (r.id === excludeRideId) return false;
        if (r.status === "Cancelled" || r.status === "Completed") return false;
        if (String(r.vehicle?.id) !== String(vehicle.id)) return false;

        const rStart = new Date(r.startTimeIso || toIsoSlot(r.pickupDate, r.pickupTime, 0)).getTime();
        const rEnd = new Date(
          r.endTimeIso || toIsoSlot(r.pickupDate, r.pickupTime, r.durationHours || 1)
        ).getTime();

        return startMs < rEnd && rStart < endMs;
      });

      if (conflict) {
        return {
          available: false,
          reason: `Booked slot overlap (${conflict.id}: ${conflict.pickupTime}, ${conflict.durationHours}h)`,
          conflictingRide: conflict,
        };
      }

      return { available: true, reason: "Available" };
    },
    [pickupDate, pickupTime, durationHours, rides]
  );

  const addAuditLog = useCallback((actorRole, action, targetId, details) => {
    setAuditLogs((prev) => [
      {
        id: `AUD-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        actorRole: actorRole || "admin",
        action,
        targetId,
        details,
      },
      ...prev,
    ]);
  }, []);

  const toggleVehicleAvailability = useCallback((vehicleId) => {
    setVehicles((prev) =>
      prev.map((veh) =>
        veh.id === vehicleId ? { ...veh, available: !veh.available, retired: false } : veh
      )
    );
  }, []);

  const toggleVehicleMaintenance = useCallback((vehicleId) => {
    setVehicles((prev) =>
      prev.map((veh) => {
        if (veh.id !== vehicleId) return veh;
        const nextMaint = !veh.maintenance;
        return {
          ...veh,
          maintenance: nextMaint,
          available: nextMaint ? false : true,
        };
      })
    );
  }, []);

  const setVehicleStatus = useCallback(
    (vehicleId, status, actorRole = "fleet") => {
      setVehicles((prev) =>
        prev.map((veh) => {
          if (veh.id !== vehicleId) return veh;
          if (status === "Available") {
            return { ...veh, available: true, maintenance: false, retired: false };
          }
          if (status === "Booked") {
            return { ...veh, available: false, maintenance: false, retired: false };
          }
          if (status === "Maintenance") {
            return { ...veh, available: false, maintenance: true, retired: false };
          }
          if (status === "Retired") {
            return { ...veh, available: false, maintenance: false, retired: true };
          }
          return veh;
        })
      );
      addAuditLog(actorRole, "VEHICLE_STATUS_CHANGED", vehicleId, `Status set to ${status}.`);
    },
    [addAuditLog]
  );

  const addVehicle = useCallback(
    (vehicleInput, actorRole = "admin") => {
      const hub = hubs.find((h) => h.id === vehicleInput.hubId) || hubs[0];
      const hourlyRate = Math.max(20, Number(vehicleInput.hourlyRate) || 49);
      const newVehicle = {
        id: `veh-${Math.floor(200 + Math.random() * 799)}`,
        name: vehicleInput.name?.trim() || "New Two-Wheeler",
        category: vehicleInput.category || "Scooter",
        fuelType: vehicleInput.fuelType || "Petrol",
        transmission: vehicleInput.transmission || "Automatic",
        hubId: hub.id,
        hubName: hub.name,
        rating: 4.8,
        reviewsCount: 1,
        available: true,
        maintenance: false,
        retired: false,
        helmetIncluded: true,
        securityDeposit: Math.max(500, Number(vehicleInput.securityDeposit) || 1000),
        hourlyRate,
        dailyRate: Math.max(100, Number(vehicleInput.dailyRate) || Math.round((599 * hourlyRate) / 49)),
        lateFeePerHour: Math.max(20, Number(vehicleInput.lateFeePerHour) || Math.round(hourlyRate * 1.5)),
        gracePeriodMinutes: Math.max(0, Number(vehicleInput.gracePeriodMinutes ?? 15)),
        kmLimitPerHour: Number(vehicleInput.kmLimitPerHour) || 15,
        extraKmCharge: Number(vehicleInput.extraKmCharge) || 4,
        fuelPolicy: vehicleInput.fuelPolicy || "Return with the same fuel/charge level.",
        image:
          vehicleInput.image ||
          "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&q=80",
      };
      setVehicles((prev) => [newVehicle, ...prev]);
      addAuditLog(actorRole, "VEHICLE_ADDED", newVehicle.id, `Added ${newVehicle.name} at ${hub.name}.`);
      return newVehicle;
    },
    [hubs, addAuditLog]
  );

  const updateVehicle = useCallback(
    (vehicleId, updates, actorRole = "admin") => {
      const hubMatch = updates.hubId ? hubs.find((h) => h.id === updates.hubId) : null;
      setVehicles((prev) =>
        prev.map((veh) =>
          veh.id === vehicleId
            ? {
                ...veh,
                ...updates,
                hubName: hubMatch ? hubMatch.name : updates.hubName || veh.hubName,
              }
            : veh
        )
      );
      addAuditLog(actorRole, "VEHICLE_UPDATED", vehicleId, "Updated vehicle specifications/pricing.");
    },
    [hubs, addAuditLog]
  );

  const updateVehicleHourlyRate = useCallback((vehicleId, newRate) => {
    const safeRate = Math.max(20, Number(newRate) || 20);
    setVehicles((prev) =>
      prev.map((veh) =>
        veh.id === vehicleId
          ? {
              ...veh,
              hourlyRate: safeRate,
              dailyRate: Math.round((599 * safeRate) / 49),
              lateFeePerHour: Math.round(safeRate * 1.5),
            }
          : veh
      )
    );
  }, []);

  const updateVehiclePricing = useCallback(
    (vehicleId, pricingUpdates, actorRole = "admin") => {
      setVehicles((prev) =>
        prev.map((veh) => {
          if (veh.id !== vehicleId) return veh;
          return {
            ...veh,
            hourlyRate: Math.max(20, Number(pricingUpdates.hourlyRate ?? veh.hourlyRate)),
            dailyRate: Math.max(100, Number(pricingUpdates.dailyRate ?? veh.dailyRate)),
            lateFeePerHour: Math.max(20, Number(pricingUpdates.lateFeePerHour ?? veh.lateFeePerHour ?? 75)),
            gracePeriodMinutes: Math.max(0, Number(pricingUpdates.gracePeriodMinutes ?? veh.gracePeriodMinutes ?? 15)),
            securityDeposit: Math.max(0, Number(pricingUpdates.securityDeposit ?? veh.securityDeposit)),
          };
        })
      );
      addAuditLog(actorRole, "PRICING_UPDATED", vehicleId, "Updated hourly/daily/late fee/deposit settings.");
    },
    [addAuditLog]
  );

  const addCoupon = useCallback(
    (couponInput, actorRole = "admin") => {
      const cleanCode = String(couponInput.code || "")
        .trim()
        .toUpperCase();
      if (!cleanCode) return { ok: false, error: "Coupon code is required." };
      if (coupons.some((c) => c.code === cleanCode)) {
        return { ok: false, error: `Coupon ${cleanCode} already exists.` };
      }
      const nextCoupon = {
        code: cleanCode,
        discountType: couponInput.discountType === "flat" ? "flat" : "percent",
        value: Math.max(1, Number(couponInput.value) || 10),
        maxDiscount: couponInput.maxDiscount ? Number(couponInput.maxDiscount) : null,
        active: true,
        description: couponInput.description?.trim() || "Promotional offer",
      };
      setCoupons((prev) => [nextCoupon, ...prev]);
      addAuditLog(actorRole, "COUPON_CREATED", cleanCode, `Created coupon ${cleanCode}.`);
      return { ok: true, coupon: nextCoupon };
    },
    [coupons, addAuditLog]
  );

  const toggleCouponStatus = useCallback(
    (code, actorRole = "admin") => {
      setCoupons((prev) =>
        prev.map((c) => (c.code === code ? { ...c, active: !c.active } : c))
      );
      addAuditLog(actorRole, "COUPON_TOGGLED", code, `Toggled active state for coupon ${code}.`);
    },
    [addAuditLog]
  );

  const getPricingForVehicle = useCallback(
    (vehicle, hours = durationHours, helmets = helmetCount) => {
      if (!vehicle) {
        return {
          baseFare: 0,
          baseRental: 0,
          helmetFare: 0,
          convenienceFee: 29,
          gstAmount: 0,
          discount: 0,
          securityDeposit: 1500,
          totalPayable: 1500,
        };
      }
      return calculateBookingPricing({
        vehicle,
        durationHours: hours,
        helmetCount: helmets,
        couponCode,
        coupons,
      });
    },
    [durationHours, helmetCount, couponCode, coupons]
  );

  const createBooking = useCallback(
    (vehicle, overrides = {}) => {
      const targetVehicle = vehicles.find(
        (item) => item._id === String(vehicle?._id || vehicle?.id || "")
      );
      if (!targetVehicle || !isMongoObjectId(targetVehicle._id)) {
        return { error: "Select a vehicle from the backend catalog before booking." };
      }
      const slotDate = overrides.pickupDate || pickupDate;
      const slotTime = overrides.pickupTime || pickupTime;
      const hrs = Math.max(1, Number(overrides.durationHours ?? durationHours) || 1);
      const helmets = Math.max(0, Number(overrides.helmetCount ?? helmetCount) || 0);
      const hub =
        hubs.find((h) => h.id === (overrides.hubId || targetVehicle.hubId)) ||
        selectedHub ||
        hubs[0];

      const availability = checkVehicleAvailability(targetVehicle, slotDate, slotTime, hrs);
      if (!availability.available) {
        return { error: availability.reason };
      }

      const pricing = getPricingForVehicle(targetVehicle, hrs, helmets);
      const startIso = toIsoSlot(slotDate, slotTime, 0);
      const endIso = toIsoSlot(slotDate, slotTime, hrs);
      const bookingId = `BKG-${Math.floor(1000 + Math.random() * 9000)}`;

      const newRide = {
        id: bookingId,
        vehicle: targetVehicle,
        hubId: hub.id,
        hubName: hub.name,
        area: hub.area,
        distanceKm: hub.distanceKm,
        pickupDate: slotDate,
        pickupTime: slotTime,
        startTimeIso: startIso,
        endTimeIso: endIso,
        durationHours: hrs,
        extensionHours: 0,
        extensionCharges: 0,
        helmetCount: helmets,
        totalPaid: pricing.totalPayable,
        securityDeposit: pricing.securityDeposit,
        depositStatus: "Held",
        status: "Confirmed",
        remainingSeconds: hrs * 3600,
        overdueMinutes: 0,
        lateFee: 0,
        damageDeduction: 0,
        createdAt: new Date().toLocaleString(),
        refundAmount: 0,
        preRidePhotos: [],
        postRidePhotos: [],
        returnHubId: hub.id,
        returnHubName: hub.name,
        finalBill: null,
      };

      setRides((prev) => [newRide, ...prev]);

      pushNotification({
        dedupeKey: `confirm-${bookingId}`,
        type: "confirmation",
        code: "NTF-01",
        title: "Booking & Payment Confirmed",
        message: `${bookingId} for ${targetVehicle.name} (${hrs}h) at ${hub.name} confirmed. Paid ₹${pricing.totalPayable}.`,
        rideId: bookingId,
      });

      pushNotification({
        dedupeKey: `pickup-${bookingId}`,
        type: "pickup_reminder",
        code: "NTF-02",
        title: "Pickup Reminder",
        message: `Pickup for ${bookingId} (${slotDate} ${slotTime}) at ${hub.name}. Verify KYC & upload 1+ pre-ride photo to unlock.`,
        rideId: bookingId,
      });

      return newRide;
    },
    [
      vehicles,
      pickupDate,
      pickupTime,
      durationHours,
      helmetCount,
      hubs,
      selectedHub,
      checkVehicleAvailability,
      getPricingForVehicle,
      pushNotification,
    ]
  );

  const previewCancellationRefund = useCallback((ride) => {
    if (!ride || ride.status !== "Confirmed") {
      return { penalty: 0, refundableTotal: 0 };
    }
    const rentalPart = Math.max(0, (ride.totalPaid || 0) - (ride.securityDeposit || 0));
    const penalty = Math.round(rentalPart * 0.1);
    const refundableTotal = Math.max(0, (ride.totalPaid || 0) - penalty);
    return { penalty, refundableTotal };
  }, []);

  const cancelRide = useCallback(
    (rideId) => {
      let refundedRide = null;
      setRides((prev) =>
        prev.map((ride) => {
          if (ride.id !== rideId) return ride;
          const { refundableTotal } = previewCancellationRefund(ride);
          refundedRide = {
            ...ride,
            status: "Cancelled",
            depositStatus: "Refunded",
            refundAmount: refundableTotal,
            remainingSeconds: 0,
          };
          return refundedRide;
        })
      );

      if (refundedRide) {
        pushNotification({
          dedupeKey: `cancel-refund-${rideId}`,
          type: "deposit",
          code: "NTF-05",
          title: "Cancellation & Deposit Refund",
          message: `${rideId} cancelled. Deposit & eligible refund of ₹${refundedRide.refundAmount} initiated.`,
          rideId,
        });
      }
    },
    [previewCancellationRefund, pushNotification]
  );

  const addRidePhoto = useCallback((rideId, phase, photo) => {
    setRides((prev) =>
      prev.map((ride) => {
        if (ride.id !== rideId) return ride;
        const field = phase === "post" ? "postRidePhotos" : "preRidePhotos";
        const current = Array.isArray(ride[field]) ? ride[field] : [];
        return {
          ...ride,
          [field]: [...current, photo],
        };
      })
    );
  }, []);

  const removeRidePhoto = useCallback((rideId, phase, photoId) => {
    setRides((prev) =>
      prev.map((ride) => {
        if (ride.id !== rideId) return ride;
        const field = phase === "post" ? "postRidePhotos" : "preRidePhotos";
        const current = Array.isArray(ride[field]) ? ride[field] : [];
        return {
          ...ride,
          [field]: current.filter((p) => p.id !== photoId),
        };
      })
    );
  }, []);

  const updateRideReturnHub = useCallback(
    (rideId, returnHubId) => {
      const targetHub = hubs.find((h) => h.id === returnHubId) || hubs[0];
      setRides((prev) =>
        prev.map((ride) =>
          ride.id === rideId
            ? {
                ...ride,
                returnHubId: targetHub.id,
                returnHubName: targetHub.name,
              }
            : ride
        )
      );
    },
    [hubs]
  );

  const startRide = useCallback(
    (rideId, kycStatus) => {
      const target = rides.find((r) => r.id === rideId);
      if (!target) return { ok: false, error: "Ride not found." };
      if (kycStatus !== "verified") {
        return {
          ok: false,
          error: "KYC verification required before starting ride (RID-01).",
        };
      }
      if (!target.preRidePhotos || target.preRidePhotos.length < 1) {
        return {
          ok: false,
          error: "Upload at least 1 pre-ride condition photo in the handover checklist (RID-02).",
        };
      }

      setRides((prev) =>
        prev.map((ride) =>
          ride.id === rideId ? { ...ride, status: "Active" } : ride
        )
      );

      pushNotification({
        dedupeKey: `started-${rideId}`,
        type: "confirmation",
        code: "NTF-01",
        title: "Ride Started",
        message: `Handover verified for ${rideId} (${target.vehicle.name}). Ride Safely!`,
        rideId,
      });

      return { ok: true };
    },
    [rides, pushNotification]
  );

  const canExtendRide = useCallback(
    (rideId, extendHours = 1) => {
      const target = rides.find((r) => r.id === rideId);
      if (!target) return { allowed: false, reason: "Ride not found." };
      if (target.status !== "Active") {
        return { allowed: false, reason: "Only Active rides can be extended." };
      }
      const addHrs = Math.max(1, Number(extendHours) || 1);
      const currentEndIso =
        target.endTimeIso ||
        toIsoSlot(target.pickupDate, target.pickupTime, target.durationHours || 1);

      const availability = checkVehicleAvailability(
        target.vehicle,
        target.pickupDate,
        target.pickupTime,
        addHrs,
        rideId,
        currentEndIso
      );

      if (!availability.available) {
        return {
          allowed: false,
          reason: `Extension unavailable: ${availability.reason}`,
          conflictingRide: availability.conflictingRide,
        };
      }

      const pricing = calculateExtensionPricing({
        vehicle: target.vehicle,
        currentDurationHours: target.durationHours,
        extendHours: addHrs,
      });

      return { allowed: true, pricing };
    },
    [rides, checkVehicleAvailability]
  );

  const extendRide = useCallback(
    (rideId, extendHours = 1) => {
      const check = canExtendRide(rideId, extendHours);
      const target = rides.find((r) => r.id === rideId);

      if (!check.allowed) {
        pushNotification({
          dedupeKey: `ext-blocked-${rideId}-${extendHours}`,
          type: "ending_reminder",
          code: "NTF-03",
          title: "Extension Unavailable — Plan Return",
          message: `${rideId}: Cannot extend by ${extendHours}h (${check.reason}). Please return on time.`,
          rideId,
        });
        return { ok: false, error: check.reason };
      }

      const { pricing } = check;
      const addSeconds = pricing.extendHours * 3600;
      const currentEnd = new Date(
        target.endTimeIso || toIsoSlot(target.pickupDate, target.pickupTime, target.durationHours)
      );
      currentEnd.setHours(currentEnd.getHours() + pricing.extendHours);
      const nextEndIso = currentEnd.toISOString();

      setRides((prev) =>
        prev.map((ride) =>
          ride.id === rideId
            ? {
                ...ride,
                durationHours: pricing.newDurationHours,
                extensionHours: (ride.extensionHours || 0) + pricing.extendHours,
                extensionCharges: (ride.extensionCharges || 0) + pricing.totalExtensionPayable,
                totalPaid: (ride.totalPaid || 0) + pricing.totalExtensionPayable,
                remainingSeconds: Math.max(0, (ride.remainingSeconds || 0) + addSeconds),
                endTimeIso: nextEndIso,
              }
            : ride
        )
      );

      pushNotification({
        dedupeKey: `ext-ok-${rideId}-${pricing.newDurationHours}`,
        type: "confirmation",
        code: "NTF-01",
        title: "Ride Extended & Paid",
        message: `${rideId} extended by +${pricing.extendHours}h (new total ${pricing.newDurationHours}h). Charged ₹${pricing.totalExtensionPayable}.`,
        rideId,
      });

      return { ok: true, pricing };
    },
    [canExtendRide, rides, pushNotification]
  );

  const markRideOverdue = useCallback(
    (rideId, overdueMinutes = 25) => {
      const target = rides.find((r) => r.id === rideId);
      if (!target) return;
      const mins = Math.max(1, Number(overdueMinutes) || 25);
      const late = calculateLateReturnFee({ vehicle: target.vehicle, overdueMinutes: mins });

      setRides((prev) =>
        prev.map((ride) =>
          ride.id === rideId
            ? {
                ...ride,
                status: "Overdue",
                remainingSeconds: 0,
                overdueMinutes: mins,
                lateFee: late.lateFee,
                depositStatus: late.lateFee > 0 ? "Adjusted" : ride.depositStatus,
              }
            : ride
        )
      );

      pushNotification({
        dedupeKey: `overdue-${rideId}`,
        type: "overdue",
        code: "NTF-04",
        title: "Overdue Return Alert",
        message:
          late.lateFee > 0
            ? `${rideId} is overdue by ${mins} mins (past ${late.graceMinutes}-min grace). Late fee ₹${late.lateFee} accruing.`
            : `${rideId} is ${mins} mins past end time (within ${late.graceMinutes}-min grace period). Return soon to avoid late fees.`,
        rideId,
      });
    },
    [rides, pushNotification]
  );

  const completeRide = useCallback(
    (rideId, { returnHubId, overdueMinutes, damageDeduction = 0 } = {}) => {
      const target = rides.find((r) => r.id === rideId);
      if (!target) return { ok: false, error: "Ride not found." };

      const hubIdToUse = returnHubId || target.returnHubId || target.hubId;
      const returnHub = hubs.find((h) => h.id === hubIdToUse);
      if (!returnHub) {
        return { ok: false, error: "Please select and confirm a return hub (RID-05)." };
      }

      if (!target.postRidePhotos || target.postRidePhotos.length < 1) {
        return {
          ok: false,
          error: "Upload at least 1 post-ride condition photo before ending the ride (RID-05).",
        };
      }

      const finalBill = calculateFinalRideBill(target, {
        overdueMinutes: overdueMinutes != null ? overdueMinutes : target.overdueMinutes,
        damageDeduction,
      });

      const completedRide = {
        ...target,
        status: "Completed",
        remainingSeconds: 0,
        returnHubId: returnHub.id,
        returnHubName: returnHub.name,
        overdueMinutes: finalBill.lateBreakdown.overdueMinutes,
        lateFee: finalBill.lateFee,
        damageDeduction: finalBill.damageDeduction,
        depositStatus: finalBill.depositStatus,
        refundAmount: finalBill.depositRefundable,
        finalBill,
      };

      setRides((prev) => prev.map((r) => (r.id === rideId ? completedRide : r)));

      pushNotification({
        dedupeKey: `complete-${rideId}`,
        type: "deposit",
        code: "NTF-05",
        title: "Ride Completed & Deposit Settled",
        message: `${rideId} returned at ${returnHub.name}. Security deposit ${finalBill.depositStatus}: ₹${finalBill.depositRefundable} refundable${
          finalBill.depositDeducted > 0 ? ` (₹${finalBill.depositDeducted} deducted)` : ""
        }.`,
        rideId,
      });

      return { ok: true, ride: completedRide, finalBill };
    },
    [rides, hubs, pushNotification]
  );

  // Preserve backward-compatible updateRideStatus signature
  const updateRideStatus = useCallback(
    (rideId, nextStatus, extendHours = 0) => {
      if (extendHours > 0) {
        return extendRide(rideId, extendHours);
      }
      if (nextStatus === "Overdue") {
        markRideOverdue(rideId, 25);
        return { ok: true };
      }
      setRides((prev) =>
        prev.map((ride) => {
          if (ride.id !== rideId) return ride;
          const nextDepositStatus =
            nextStatus === "Completed"
              ? "Refunded"
              : nextStatus === "Overdue"
              ? "Adjusted"
              : ride.depositStatus;
          return {
            ...ride,
            status: nextStatus,
            depositStatus: nextDepositStatus,
          };
        })
      );
      return { ok: true };
    },
    [extendRide, markRideOverdue]
  );

  const adminModifyBooking = useCallback(
    (rideId, { hubId, pickupDate: nextDate, pickupTime: nextTime, durationHours: nextHrs, status: nextStatus, note }, actorRole = "admin") => {
      const targetHub = hubId ? hubs.find((h) => h.id === hubId) : null;
      setRides((prev) =>
        prev.map((ride) => {
          if (ride.id !== rideId) return ride;
          const hrs = Math.max(1, Number(nextHrs ?? ride.durationHours));
          const pDate = nextDate || ride.pickupDate;
          const pTime = nextTime || ride.pickupTime;
          return {
            ...ride,
            hubId: targetHub ? targetHub.id : ride.hubId,
            hubName: targetHub ? targetHub.name : ride.hubName,
            pickupDate: pDate,
            pickupTime: pTime,
            durationHours: hrs,
            startTimeIso: toIsoSlot(pDate, pTime, 0),
            endTimeIso: toIsoSlot(pDate, pTime, hrs),
            status: nextStatus || ride.status,
          };
        })
      );
      addAuditLog(
        actorRole,
        "BOOKING_MODIFIED",
        rideId,
        note || `Updated booking ${rideId} (${nextStatus || "unchanged"}, ${nextHrs || "same"}h).`
      );
    },
    [hubs, addAuditLog]
  );

  const adminCancelBooking = useCallback(
    (rideId, reason = "Cancelled by Admin/Support", actorRole = "admin") => {
      cancelRide(rideId);
      addAuditLog(actorRole, "BOOKING_CANCELLED", rideId, reason);
    },
    [cancelRide, addAuditLog]
  );

  const settleBookingDeposit = useCallback(
    (rideId, { damageDeduction = 0, overdueMinutes, note = "" }, actorRole = "support") => {
      const target = rides.find((r) => r.id === rideId);
      if (!target) return { ok: false, error: "Booking not found." };

      const bill = calculateFinalRideBill(target, {
        overdueMinutes: overdueMinutes != null ? Number(overdueMinutes) : target.overdueMinutes,
        damageDeduction: Number(damageDeduction || 0),
      });

      setRides((prev) =>
        prev.map((r) =>
          r.id === rideId
            ? {
                ...r,
                status: r.status === "Confirmed" ? "Confirmed" : "Completed",
                overdueMinutes: bill.lateBreakdown.overdueMinutes,
                lateFee: bill.lateFee,
                damageDeduction: bill.damageDeduction,
                depositStatus: bill.depositStatus,
                refundAmount: bill.depositRefundable,
                finalBill: bill,
              }
            : r
        )
      );

      pushNotification({
        dedupeKey: `settle-${rideId}-${bill.depositRefundable}-${bill.depositDeducted}`,
        type: "deposit",
        code: "NTF-05",
        title: "Deposit Settlement Updated",
        message: `${rideId} deposit settled (${bill.depositStatus}): ₹${bill.depositRefundable} refundable, ₹${bill.depositDeducted} deducted.${note ? ` Note: ${note}` : ""}`,
        rideId,
      });

      addAuditLog(
        actorRole,
        "DEPOSIT_SETTLED",
        rideId,
        `Deposit ${bill.depositStatus}: Refund ₹${bill.depositRefundable}, Deducted ₹${bill.depositDeducted}. ${note}`
      );

      return { ok: true, bill };
    },
    [rides, pushNotification, addAuditLog]
  );

  const createSupportTicket = useCallback(
    ({ rideId, customerName, category, subject, description }) => {
      const ticket = {
        id: `TKT-${Math.floor(400 + Math.random() * 599)}`,
        rideId: rideId || "GENERAL",
        customerName: customerName || "Customer",
        category: category || "General Support",
        subject: subject?.trim() || "Support Inquiry",
        description: description?.trim() || "",
        status: "Open",
        resolutionNote: "",
        refundAdjustment: 0,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setSupportTickets((prev) => [ticket, ...prev]);
      return ticket;
    },
    []
  );

  const resolveSupportTicket = useCallback(
    (ticketId, { status = "Resolved", resolutionNote = "", refundAdjustment = 0 }, actorRole = "support") => {
      const targetTicket = supportTickets.find((t) => t.id === ticketId);
      const extraRefund = Math.max(0, Number(refundAdjustment || 0));

      setSupportTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                status,
                resolutionNote,
                refundAdjustment: extraRefund,
              }
            : t
        )
      );

      if (targetTicket && extraRefund > 0 && targetTicket.rideId) {
        setRides((prev) =>
          prev.map((r) =>
            r.id === targetTicket.rideId
              ? {
                  ...r,
                  refundAmount: (r.refundAmount || 0) + extraRefund,
                  depositStatus: "Refunded",
                }
              : r
          )
        );
        pushNotification({
          dedupeKey: `tkt-refund-${ticketId}`,
          type: "deposit",
          code: "NTF-05",
          title: "Dispute Refund Processed",
          message: `Ticket ${ticketId} (${targetTicket.rideId}): ₹${extraRefund} refund adjustment approved.`,
          rideId: targetTicket.rideId,
        });
      }

      addAuditLog(
        actorRole,
        "SUPPORT_TICKET_UPDATED",
        ticketId,
        `Ticket ${status}${extraRefund > 0 ? ` with ₹${extraRefund} refund` : ""}. ${resolutionNote}`
      );
    },
    [supportTickets, pushNotification, addAuditLog]
  );

  const notifyEndingSoon = useCallback(
    (rideId, minsLeft) => {
      const target = rides.find((r) => r.id === rideId);
      if (!target) return;
      pushNotification({
        dedupeKey: `ending-soon-${rideId}`,
        type: "ending_reminder",
        code: "NTF-03",
        title: "Ride Ending Reminder",
        message: `${rideId} (${target.vehicle.name}) has ~${minsLeft} mins left. Extend in-app or head to ${target.hubName}.`,
        rideId,
      });
    },
    [rides, pushNotification]
  );

  return (
    <BookingContext.Provider
      value={{
        hubs,
        hubsLoading,
        refreshHubs,
        filteredHubs,
        selectedHubId,
        setSelectedHubId,
        selectHub: setSelectedHubId,
        selectedHub,
        areaQuery,
        setAreaQuery,
        searchQuery: areaQuery,
        setSearchQuery: setAreaQuery,
        maxDistanceKm,
        setMaxDistanceKm,
        userLocation,
        locationStatus,
        detectUserLocation,
        clearUserLocation,
        vehicles,
        vehicleCatalogStatus,
        vehicleCatalogError,
        selectedVehicle,
        setSelectedVehicle,
        toggleVehicleAvailability,
        toggleVehicleMaintenance,
        setVehicleStatus,
        refreshVehicles,
        addVehicle,
        updateVehicle,
        updateVehicleHourlyRate,
        updateVehiclePricing,
        checkVehicleAvailability,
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
        helmetCount,
        setHelmetCount,
        couponCode,
        setCouponCode,
        coupons,
        addCoupon,
        toggleCouponStatus,
        holdSecondsLeft,
        isHoldingSlot,
        startSlotHold,
        rides,
        bookings: rides,
        getPricingForVehicle,
        createBooking,
        previewCancellationRefund,
        cancelRide,
        adminModifyBooking,
        adminCancelBooking,
        settleBookingDeposit,
        addRidePhoto,
        removeRidePhoto,
        updateRideReturnHub,
        startRide,
        canExtendRide,
        extendRide,
        markRideOverdue,
        completeRide,
        updateRideStatus,
        activeInvoiceRide,
        setActiveInvoiceRide,
        notifications,
        unreadNotificationCount,
        pushNotification,
        notifyEndingSoon,
        markNotificationRead,
        markAllNotificationsRead,
        supportTickets,
        createSupportTicket,
        resolveSupportTicket,
        auditLogs,
        addAuditLog,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) {
    throw new Error("useBooking must be used inside BookingProvider");
  }
  return ctx;
}
