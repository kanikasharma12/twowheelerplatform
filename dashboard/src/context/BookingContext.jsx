/**
 * Booking, hub discovery, geolocation, time-window availability, pricing,
 * ride lifecycle (pre/post-ride photos, extensions, late fees, final bill),
 * cancellation refund, deposit status, notifications, and invoice state provider.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { API_ROOT } from "../utils/apiBase";
import { clampNotPastDate, getTodayLocalDateStr } from "../utils/dateUtils";
import {
  calculateBookingPricing,
  calculateExtensionPricing,
  calculateFinalRideBill,
  calculateLateReturnFee,
} from "../utils/pricing";

const BookingContext = createContext(null);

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

const INITIAL_RIDES = [];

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
    code: "RIDE10",
    discountType: "percent",
    value: 10,
    maxDiscount: 500,
    minBookingValue: 0,
    validFrom: "",
    validUntil: "",
    usageCount: 0,
    active: true,
    description: "10% off rental + helmets",
  },
  {
    code: "FIRST50",
    discountType: "flat",
    value: 50,
    maxDiscount: 50,
    minBookingValue: 0,
    validFrom: "",
    validUntil: "",
    usageCount: 0,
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
    priority: "High",
    status: "Open",
    messages: [
      {
        id: "MSG-TKT-301-1",
        author: "Priya Nair",
        role: "customer",
        text: "Please verify the return timestamp and explain the 15-minute grace period.",
        createdAt: "2026-12-02 09:45 AM",
      },
    ],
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
    priority: "Normal",
    status: "In Progress",
    messages: [
      {
        id: "MSG-TKT-302-1",
        author: "Aarav Sharma",
        role: "customer",
        text: "Could you confirm if an M-size pillion helmet is available?",
        createdAt: "2026-12-02 09:50 AM",
      },
      {
        id: "MSG-TKT-302-2",
        author: "Fleet Manager",
        role: "admin",
        text: "We are checking availability at the Sector 17 and Elante hubs.",
        createdAt: "2026-12-02 10:00 AM",
      },
    ],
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

function toDisplayBookingStatus(rawStatus) {
  const s = String(rawStatus || "").toLowerCase();
  if (s === "confirmed") return "Confirmed";
  if (s === "active") return "Active";
  if (s === "overdue") return "Overdue";
  if (s === "completed") return "Completed";
  if (s === "cancelled") return "Cancelled";
  if (s === "pending_payment") return "Pending Payment";
  return rawStatus || "Confirmed";
}

function toDisplayPaymentStatus(rawStatus) {
  const s = String(rawStatus || "").toLowerCase();
  if (s === "paid") return "Paid";
  if (s === "refunded") return "Refunded";
  if (s === "failed") return "Failed";
  return "Pending";
}

function normalizeBackendVehicle(vehicle) {
  if (!vehicle) return null;
  const hubName = vehicle.hub || vehicle.hubName || "";
  const matchingHub = HUB_LOCATIONS.find(
    (h) => h.name.toLowerCase() === hubName.toLowerCase()
  );
  const pricing = vehicle.pricing || {};
  const status = vehicle.status || "available";
  const id = String(vehicle._id || vehicle.id || "");
  return {
    ...vehicle,
    _id: id,
    id,
    brand: vehicle.brand || "",
    registrationNumber: vehicle.registrationNumber || "",
    hubId: matchingHub?.id || vehicle.hubId || HUB_LOCATIONS[0].id,
    hubName: hubName || matchingHub?.name || HUB_LOCATIONS[0].name,
    hourlyRate: Number(pricing.hourly ?? vehicle.hourlyRate ?? 49),
    dailyRate: Number(pricing.daily ?? vehicle.dailyRate ?? 499),
    slot3hRate: Number(pricing.slot3h ?? vehicle.slot3hRate ?? 0),
    securityDeposit: Number(pricing.securityDeposit ?? vehicle.securityDeposit ?? 1000),
    lateFeePerHour: Number(pricing.lateFeePerHour ?? vehicle.lateFeePerHour ?? 75),
    gracePeriodMinutes: Number(vehicle.gracePeriodMinutes ?? 15),
    maintenanceNotes: vehicle.maintenanceNotes || "",
    fuelPolicy: vehicle.fuelPolicy || "Same-to-same",
    image: (Array.isArray(vehicle.images) && vehicle.images[0]) || vehicle.image || "",
    images: Array.isArray(vehicle.images) ? vehicle.images : vehicle.image ? [vehicle.image] : [],
    available: status === "available",
    maintenance: status === "maintenance",
    retired: status === "retired",
    status,
  };
}

function normalizeBackendBooking(booking) {
  const id = String(booking._id || "");
  const pickup = booking.pickupAt ? new Date(booking.pickupAt) : null;
  const drop = booking.dropAt ? new Date(booking.dropAt) : null;
  const durationHours =
    pickup && drop && !Number.isNaN(pickup.getTime()) && !Number.isNaN(drop.getTime())
      ? Math.max(1, Math.round((drop - pickup) / (1000 * 60 * 60)))
      : 3;
  const pickupDate =
    pickup && !Number.isNaN(pickup.getTime())
      ? `${pickup.getFullYear()}-${String(pickup.getMonth() + 1).padStart(2, "0")}-${String(
          pickup.getDate()
        ).padStart(2, "0")}`
      : "";
  const pickupTime =
    pickup && !Number.isNaN(pickup.getTime())
      ? `${String(pickup.getHours()).padStart(2, "0")}:${String(pickup.getMinutes()).padStart(2, "0")}`
      : "10:00";
  const hubName = booking.hub || "";
  const matchingHub = HUB_LOCATIONS.find(
    (h) =>
      h.name.toLowerCase() === hubName.toLowerCase() ||
      h.id.toLowerCase() === hubName.toLowerCase()
  );

  const bookingTotal = Number(booking.totalAmount || 0);
  const displayStatus = toDisplayBookingStatus(booking.status);
  const displayPaymentStatus = toDisplayPaymentStatus(booking.payment?.status);
  const rawPaidField = booking.payment?.amountPaid ?? booking.amountPaid;
  const hasExplicitPaid = rawPaidField !== undefined && rawPaidField !== null && Number.isFinite(Number(rawPaidField));
  const paidAmount = hasExplicitPaid
    ? Math.max(0, Number(rawPaidField))
    : (displayPaymentStatus === "Paid" || displayPaymentStatus === "Refunded") &&
      displayStatus !== "Pending Payment"
    ? bookingTotal
    : 0;
  const dueAmount = Math.max(0, bookingTotal - paidAmount);

  return {
    id,
    _id: id,
    vehicle: normalizeBackendVehicle(booking.vehicle) || { id: "", name: "Vehicle", hubName },
    hubId: matchingHub?.id || HUB_LOCATIONS[0].id,
    hubName: matchingHub?.name || hubName,
    pickupDate,
    pickupTime,
    startTimeIso: booking.pickupAt || "",
    endTimeIso: booking.dropAt || "",
    durationHours,
    helmetCount: Number(booking.helmetCount ?? 0),
    customerName: booking.user?.name || "Customer",
    customerEmail: booking.user?.email || "",
    customerPhone: booking.user?.phone || "",
    userId: String(booking.user?._id || booking.user || ""),
    rentalAmount: Number(booking.rentalAmount || 0),
    securityDeposit: Number(booking.securityDepositAmount || 0),
    totalPaid: paidAmount,
    paidAmount,
    dueAmount,
    bookingTotal,
    status: displayStatus,
    rawStatus: booking.status,
    paymentStatus: displayPaymentStatus,
    payment: booking.payment || null,
    handoverInspection: booking.handoverInspection || null,
    returnInspection: booking.returnInspection || null,
    adminNote: booking.adminNote || "",
    preRideChecklist: booking.preRideChecklist || null,
    extensionRequest: booking.extensionRequest || null,
    depositRefund: booking.depositRefund || {
      status: booking.payment?.securityDeposit?.status === "settled" ? "refunded" : "held",
      amount: Number(booking.securityDepositAmount || 0),
    },
    depositStatus: booking.depositRefund?.status || booking.payment?.securityDeposit?.status || "Held",
    lateFee: Number(booking.payment?.securityDeposit?.lateFeeDeducted || 0),
    damageDeduction: Number(booking.payment?.securityDeposit?.damageFeeDeducted || 0),
    refundAmount: Number(booking.payment?.refundedAmount || 0),
    paymentRefundedAmount: Number(booking.payment?.refundedAmount || 0),
    depositSettlementRefunded:
      booking.payment?.securityDeposit?.status &&
      booking.payment.securityDeposit.status !== "held"
        ? Number(booking.payment.securityDeposit.releasedAmount || 0)
        : 0,
    createdAt: booking.createdAt ? new Date(booking.createdAt).toLocaleString() : "",
    createdAtIso: booking.createdAt || "",
    bookingHistory:
      Array.isArray(booking.bookingHistory) && booking.bookingHistory.length > 0
        ? booking.bookingHistory.map((entry, index) => ({
            id: String(entry._id || entry.id || `${id}-hist-${index}`),
            action: entry.action || "BOOKING_UPDATED",
            details: entry.details || entry.note || "",
            note: entry.note || entry.details || "",
            reason: entry.reason || "",
            changedBy: entry.changedBy || "Admin",
            adjustmentAmount: Number(entry.adjustmentAmount || 0),
            createdAt: entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "",
          }))
        : [
          ...(booking.createdAt
            ? [
                {
                  id: `${id}-created`,
                  action: "BOOKING_CREATED",
                  details: `Booking created (${displayStatus})`,
                  note: `Booking created (${displayStatus})`,
                  reason: "",
                  createdAt: new Date(booking.createdAt).toLocaleString(),
                },
              ]
            : []),
          ...(booking.adminNote
            ? [
                {
                  id: `${id}-override`,
                  action: "ADMIN_OVERRIDE",
                  details: booking.adminNote,
                  note: booking.adminNote,
                  reason: booking.adminNote,
                  createdAt: booking.updatedAt
                    ? new Date(booking.updatedAt).toLocaleString()
                    : "",
                },
              ]
            : []),
        ],
    paymentRefunds: Array.isArray(booking.paymentRefunds)
      ? booking.paymentRefunds
      : Number(booking.payment?.refundedAmount || 0) > 0
      ? [
          {
            id: String(booking.payment?._id || booking._id),
            amount: Number(booking.payment.refundedAmount),
            reason: booking.payment?.note || "Refund recorded",
            createdAt: booking.payment?.updatedAt
              ? new Date(booking.payment.updatedAt).toLocaleString()
              : "",
            type: "Recorded",
          },
        ]
      : [],
  };
}

export function BookingProvider({ children }) {
  const { staffToken, isStaffLoggedIn, logoutStaff } = useAuth();
  const [vehicles, setVehicles] = useState([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedHubId, setSelectedHubId] = useState(HUB_LOCATIONS[0].id);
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
  const [rides, setRides] = useState([]);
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

  const adminFetch = useCallback(
    async (path, options = {}) => {
      if (!staffToken) {
        throw new Error("Admin authentication token is missing.");
      }
      const response = await fetch(`${API_ROOT}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${staffToken}`,
          ...(options.headers || {}),
        },
      });
      const data = await response.json().catch(() => null);
      if (response.status === 401 || response.status === 403) {
        logoutStaff();
        throw new Error(data?.message || "Admin session expired. Please sign in again.");
      }
      if (!response.ok) {
        throw new Error(data?.message || `Request failed (HTTP ${response.status})`);
      }
      return data;
    },
    [staffToken, logoutStaff]
  );

  const refreshVehicles = useCallback(async () => {
    if (!isStaffLoggedIn || !staffToken) return;
    setVehiclesLoading(true);
    try {
      const data = await adminFetch("/vehicles/all");
      const list = Array.isArray(data?.vehicles) ? data.vehicles : [];
      setVehicles(list.map(normalizeBackendVehicle).filter(Boolean));
      setApiError("");
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to load vehicles.");
    } finally {
      setVehiclesLoading(false);
    }
  }, [adminFetch, isStaffLoggedIn, staffToken]);

  const refreshBookings = useCallback(async () => {
    if (!isStaffLoggedIn || !staffToken) return;
    setBookingsLoading(true);
    try {
      const data = await adminFetch("/admin/bookings");
      const list = Array.isArray(data?.bookings) ? data.bookings : [];
      setRides(list.map(normalizeBackendBooking));
      setApiError("");
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to load bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }, [adminFetch, isStaffLoggedIn, staffToken]);

  const refreshCoupons = useCallback(async () => {
    if (!isStaffLoggedIn || !staffToken) return;
    try {
      const data = await adminFetch("/admin/coupons");
      if (Array.isArray(data?.coupons)) {
        setCoupons(data.coupons);
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to load coupons.");
    }
  }, [adminFetch, isStaffLoggedIn, staffToken]);

  const normalizeSupportTicket = useCallback((ticket) => {
    if (!ticket) return null;
    return {
      ...ticket,
      id: ticket.id || String(ticket._id || ""),
      createdAt: ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : "",
      messages: Array.isArray(ticket.messages)
        ? ticket.messages.map((m) => ({
            ...m,
            id: m.id || String(m._id || `MSG-${Date.now()}`),
            createdAt: m.createdAt ? new Date(m.createdAt).toLocaleString() : "",
          }))
        : [],
    };
  }, []);

  const refreshSupportTickets = useCallback(async () => {
    if (!isStaffLoggedIn || !staffToken) return;
    try {
      const data = await adminFetch("/admin/support");
      if (Array.isArray(data?.tickets)) {
        setSupportTickets(data.tickets.map(normalizeSupportTicket).filter(Boolean));
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to load support tickets.");
    }
  }, [adminFetch, isStaffLoggedIn, staffToken, normalizeSupportTicket]);

  const refreshAuditLogs = useCallback(async () => {
    if (!isStaffLoggedIn || !staffToken) return;
    try {
      const data = await adminFetch("/admin/audit-logs");
      if (Array.isArray(data?.logs)) {
        setAuditLogs(
          data.logs.map((log) => ({
            ...log,
            id: log.id || String(log._id || ""),
            timestamp: log.createdAt
              ? new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : log.timestamp || "",
          }))
        );
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to load audit logs.");
    }
  }, [adminFetch, isStaffLoggedIn, staffToken]);

  useEffect(() => {
    if (isStaffLoggedIn && staffToken) {
      refreshVehicles();
      refreshBookings();
      refreshCoupons();
      refreshSupportTickets();
      refreshAuditLogs();
    }
  }, [
    isStaffLoggedIn,
    staffToken,
    refreshVehicles,
    refreshBookings,
    refreshCoupons,
    refreshSupportTickets,
    refreshAuditLogs,
  ]);

  const [holdSecondsLeft, setHoldSecondsLeft] = useState(600);
  const [isHoldingSlot, setIsHoldingSlot] = useState(true);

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
    if (!userLocation) {
      return HUB_LOCATIONS;
    }

    const rawDistances = HUB_LOCATIONS.map((hub) => ({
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
  }, [userLocation]);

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
    () => hubs.find((h) => h.id === selectedHubId) || hubs[0],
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

  const addAuditLog = useCallback(
    (actorRole, action, targetId, details) => {
      const now = new Date();
      const entry = {
        id: `AUD-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        timestamp: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        createdAt: now.toISOString(),
        actorRole: actorRole || "admin",
        action,
        targetId,
        details,
      };
      setAuditLogs((prev) => [entry, ...prev]);
      if (isStaffLoggedIn && staffToken) {
        adminFetch("/admin/audit-logs", {
          method: "POST",
          body: JSON.stringify({
            actorRole: actorRole || "admin",
            action,
            targetId,
            details,
          }),
        }).catch(() => {});
      }
    },
    [adminFetch, isStaffLoggedIn, staffToken]
  );

  const setVehicleStatus = useCallback(
    async (vehicleId, status, actorRole = "fleet") => {
      try {
        let data;
        if (status === "Retired") {
          data = await adminFetch(`/vehicles/${vehicleId}/retire`, { method: "PATCH" });
        } else {
          const mapped =
            status === "Available"
              ? "available"
              : status === "Booked"
              ? "booked"
              : status === "Maintenance"
              ? "maintenance"
              : String(status || "available").toLowerCase();
          data = await adminFetch(`/vehicles/${vehicleId}`, {
            method: "PUT",
            body: JSON.stringify({ status: mapped }),
          });
        }
        const normalized = normalizeBackendVehicle(data.vehicle);
        if (normalized) {
          setVehicles((prev) => prev.map((veh) => (veh.id === vehicleId ? normalized : veh)));
        }
        addAuditLog(actorRole, "VEHICLE_STATUS_CHANGED", vehicleId, `Status set to ${status}.`);
        return { ok: true, vehicle: normalized };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to update status." };
      }
    },
    [adminFetch, addAuditLog]
  );

  const toggleVehicleAvailability = useCallback(
    async (vehicleId, actorRole = "fleet") => {
      const current = vehicles.find((veh) => veh.id === vehicleId);
      const nextStatus = current?.available ? "Maintenance" : "Available";
      return setVehicleStatus(vehicleId, nextStatus, actorRole);
    },
    [vehicles, setVehicleStatus]
  );

  const toggleVehicleMaintenance = useCallback(
    async (vehicleId, actorRole = "fleet") => {
      const current = vehicles.find((veh) => veh.id === vehicleId);
      const nextStatus = current?.maintenance ? "Available" : "Maintenance";
      return setVehicleStatus(vehicleId, nextStatus, actorRole);
    },
    [vehicles, setVehicleStatus]
  );

  const addVehicle = useCallback(
    async (vehicleInput, actorRole = "admin") => {
      const hub = hubs.find((h) => h.id === vehicleInput.hubId) || hubs[0];
      const hourly = Math.max(20, Number(vehicleInput.hourlyRate) || 49);
      const daily = Math.max(100, Number(vehicleInput.dailyRate) || Math.round((599 * hourly) / 49));
      const securityDeposit = Math.max(0, Number(vehicleInput.securityDeposit ?? 1000));
      const lateFeePerHour = Math.max(0, Number(vehicleInput.lateFeePerHour ?? Math.round(hourly * 1.5)));
      const slot3h = Math.max(0, Number(vehicleInput.slot3hRate ?? Math.round(hourly * 2.5)));
      const regNo =
        String(vehicleInput.registrationNumber || "").trim().toUpperCase() ||
        `CH01MR${Math.floor(1000 + Math.random() * 9000)}`;
      const brand =
        String(vehicleInput.brand || "").trim() ||
        String(vehicleInput.name || "").trim().split(/\s+/)[0] ||
        "MotoRide";
      const imageCandidate =
        String(vehicleInput.imageUrl || "").trim() ||
        vehicleInput.image ||
        vehicleInput.photos?.[0]?.dataUrl ||
        "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&q=80";

      try {
        const data = await adminFetch("/vehicles", {
          method: "POST",
          body: JSON.stringify({
            name: vehicleInput.name?.trim() || "New Two-Wheeler",
            brand,
            registrationNumber: regNo,
            category: vehicleInput.category || "Scooter",
            fuelType: vehicleInput.fuelType || "Petrol",
            transmission: vehicleInput.transmission || "Automatic",
            hub: hub.name,
            pricing: {
              slot3h,
              hourly,
              daily,
              securityDeposit,
              lateFeePerHour,
            },
            images: imageCandidate ? [imageCandidate] : [],
            status: "available",
          }),
        });
        const normalized = normalizeBackendVehicle(data.vehicle);
        if (normalized) {
          setVehicles((prev) => [normalized, ...prev]);
          addAuditLog(actorRole, "VEHICLE_ADDED", normalized.id, `Added ${normalized.name} at ${hub.name}.`);
        }
        return { ok: true, vehicle: normalized };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to add vehicle." };
      }
    },
    [adminFetch, hubs, addAuditLog]
  );

  const updateVehicle = useCallback(
    async (vehicleId, updates, actorRole = "admin") => {
      const hubMatch = updates.hubId ? hubs.find((h) => h.id === updates.hubId) : null;
      const payload = {};
      if (updates.name !== undefined) payload.name = String(updates.name).trim();
      if (updates.brand !== undefined && String(updates.brand).trim()) {
        payload.brand = String(updates.brand).trim();
      }
      if (updates.registrationNumber !== undefined && String(updates.registrationNumber).trim()) {
        payload.registrationNumber = String(updates.registrationNumber).trim().toUpperCase();
      }
      if (updates.category !== undefined) payload.category = updates.category;
      if (updates.fuelType !== undefined) payload.fuelType = updates.fuelType;
      if (updates.transmission !== undefined) payload.transmission = updates.transmission;
      if (updates.maintenanceNotes !== undefined) {
        payload.maintenanceNotes = String(updates.maintenanceNotes || "").trim();
      }
      if (updates.fuelPolicy !== undefined) {
        payload.fuelPolicy = String(updates.fuelPolicy || "").trim();
      }
      if (updates.documents !== undefined) {
        payload.documents = updates.documents;
      }
      if (
        updates.hourlyRate !== undefined ||
        updates.dailyRate !== undefined ||
        updates.securityDeposit !== undefined ||
        updates.lateFeePerHour !== undefined ||
        updates.slot3hRate !== undefined ||
        updates.pricing !== undefined
      ) {
        const existingVehicle = vehicles.find((v) => v.id === vehicleId);
        payload.pricing = {
          slot3h: Number(updates.pricing?.slot3h ?? updates.slot3hRate ?? existingVehicle?.slot3hRate ?? 0),
          hourly: Number(updates.pricing?.hourly ?? updates.hourlyRate ?? existingVehicle?.hourlyRate ?? 49),
          daily: Number(updates.pricing?.daily ?? updates.dailyRate ?? existingVehicle?.dailyRate ?? 499),
          securityDeposit: Number(
            updates.pricing?.securityDeposit ??
              updates.securityDeposit ??
              existingVehicle?.securityDeposit ??
              1000
          ),
          lateFeePerHour: Number(
            updates.pricing?.lateFeePerHour ??
              updates.lateFeePerHour ??
              existingVehicle?.lateFeePerHour ??
              75
          ),
        };
      }
      if (hubMatch || updates.hubName) payload.hub = hubMatch ? hubMatch.name : updates.hubName;
      if (updates.imageUrl !== undefined && String(updates.imageUrl).trim()) {
        payload.images = [String(updates.imageUrl).trim()];
      } else if (Array.isArray(updates.photos) && updates.photos[0]?.dataUrl) {
        payload.images = [updates.photos[0].dataUrl];
      }

      try {
        const data = await adminFetch(`/vehicles/${vehicleId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        const normalized = normalizeBackendVehicle(data.vehicle);
        if (normalized) {
          setVehicles((prev) => prev.map((veh) => (veh.id === vehicleId ? normalized : veh)));
        }
        addAuditLog(actorRole, "VEHICLE_UPDATED", vehicleId, "Updated vehicle specifications.");
        return { ok: true, vehicle: normalized };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to update vehicle." };
      }
    },
    [adminFetch, hubs, vehicles, addAuditLog]
  );

  const deleteVehicle = useCallback(
    async (vehicleId, actorRole = "admin") => {
      try {
        await adminFetch(`/vehicles/${vehicleId}`, { method: "DELETE" });
        setVehicles((prev) => prev.filter((veh) => veh.id !== vehicleId));
        addAuditLog(actorRole, "VEHICLE_DELETED", vehicleId, "Deleted vehicle from fleet.");
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to delete vehicle." };
      }
    },
    [adminFetch, addAuditLog]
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
    async (vehicleId, pricingUpdates, actorRole = "admin") => {
      const existing = vehicles.find((v) => v.id === vehicleId);
      const nextPricing = {
        slot3h: Number(pricingUpdates.slot3hRate ?? existing?.slot3hRate ?? 0),
        hourly: Math.max(20, Number(pricingUpdates.hourlyRate ?? existing?.hourlyRate ?? 49)),
        daily: Math.max(100, Number(pricingUpdates.dailyRate ?? existing?.dailyRate ?? 499)),
        securityDeposit: Math.max(0, Number(pricingUpdates.securityDeposit ?? existing?.securityDeposit ?? 1000)),
        lateFeePerHour: Math.max(0, Number(pricingUpdates.lateFeePerHour ?? existing?.lateFeePerHour ?? 75)),
      };
      const nextGrace = Math.max(
        0,
        Number(pricingUpdates.gracePeriodMinutes ?? existing?.gracePeriodMinutes ?? 15)
      );
      try {
        const data = await adminFetch(`/vehicles/${vehicleId}`, {
          method: "PUT",
          body: JSON.stringify({ pricing: nextPricing, gracePeriodMinutes: nextGrace }),
        });
        const normalized = normalizeBackendVehicle(data.vehicle);
        if (normalized) {
          setVehicles((prev) => prev.map((veh) => (veh.id === vehicleId ? normalized : veh)));
        }
        addAuditLog(actorRole, "PRICING_UPDATED", vehicleId, "Updated hourly/daily/late fee/deposit settings.");
        return { ok: true, vehicle: normalized };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to update pricing." };
      }
    },
    [adminFetch, vehicles, addAuditLog]
  );

  const updateRideFleetInspection = useCallback(
    async (rideId, inspectionType, inspection, actorRole = "fleet") => {
      if (inspectionType !== "handover" && inspectionType !== "return") {
        throw new Error(`Unsupported fleet inspection type: ${inspectionType}`);
      }
      try {
        const data = await adminFetch(`/admin/bookings/${rideId}/inspection`, {
          method: "PATCH",
          body: JSON.stringify({
            inspectionType,
            condition: inspection?.condition || "Passed",
            notes: inspection?.notes || "",
          }),
        });
        if (data?.booking) {
          const normalized = normalizeBackendBooking(data.booking);
          setRides((prev) => prev.map((ride) => (ride.id === rideId ? normalized : ride)));
        } else {
          setRides((prev) =>
            prev.map((ride) =>
              ride.id === rideId
                ? { ...ride, [`${inspectionType}Inspection`]: inspection }
                : ride
            )
          );
        }
        addAuditLog(
          actorRole,
          `${inspectionType.toUpperCase()}_INSPECTION`,
          rideId,
          `${inspectionType === "handover" ? "Handover" : "Return"} inspection recorded.`
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to save inspection." };
      }
    },
    [adminFetch, addAuditLog]
  );

  const addCoupon = useCallback(
    async (couponInput, actorRole = "admin") => {
      const cleanCode = String(couponInput.code || "")
        .trim()
        .toUpperCase();
      if (!cleanCode) return { ok: false, error: "Coupon code is required." };
      if (coupons.some((c) => c.code === cleanCode)) {
        return { ok: false, error: `Coupon ${cleanCode} already exists.` };
      }
      const value = Number(couponInput.value);
      if (!Number.isFinite(value) || value <= 0) {
        return { ok: false, error: "Discount value must be greater than zero." };
      }
      if (couponInput.discountType === "percent" && value > 100) {
        return { ok: false, error: "Percentage discounts cannot exceed 100%." };
      }
      const validFrom = couponInput.validFrom || "";
      const validUntil = couponInput.validUntil || "";
      if (validFrom && validUntil && validFrom > validUntil) {
        return { ok: false, error: "The end date must be on or after the start date." };
      }
      const minBookingValue = Number(couponInput.minBookingValue || 0);
      const maxDiscount =
        couponInput.maxDiscount === "" || couponInput.maxDiscount == null
          ? null
          : Number(couponInput.maxDiscount);
      if (!Number.isFinite(minBookingValue) || minBookingValue < 0) {
        return { ok: false, error: "Minimum booking value must be a non-negative amount." };
      }
      if (maxDiscount != null && (!Number.isFinite(maxDiscount) || maxDiscount < 0)) {
        return { ok: false, error: "Maximum discount must be a non-negative amount." };
      }

      const payload = {
        code: cleanCode,
        discountType: couponInput.discountType === "flat" ? "flat" : "percent",
        value,
        maxDiscount,
        minBookingValue,
        validFrom,
        validUntil,
        active: couponInput.active !== false,
        description: couponInput.description?.trim() || "Promotional offer",
      };

      try {
        const data = await adminFetch("/admin/coupons", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        const savedCoupon = data?.coupon || { ...payload, usageCount: 0 };
        setCoupons((prev) => [savedCoupon, ...prev]);
        addAuditLog(actorRole, "COUPON_CREATED", cleanCode, `Created coupon ${cleanCode}.`);
        return { ok: true, coupon: savedCoupon };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to save coupon.",
        };
      }
    },
    [coupons, adminFetch, addAuditLog]
  );

  const updateCoupon = useCallback(
    async (code, updates, actorRole = "admin") => {
      const cleanCode = String(updates.code || code).trim().toUpperCase();
      const value = Number(updates.value);
      if (!cleanCode) return { ok: false, error: "Coupon code is required." };
      if (coupons.some((coupon) => coupon.code !== code && coupon.code === cleanCode)) {
        return { ok: false, error: `Coupon ${cleanCode} already exists.` };
      }
      if (!Number.isFinite(value) || value <= 0) {
        return { ok: false, error: "Discount value must be greater than zero." };
      }
      if (updates.discountType === "percent" && value > 100) {
        return { ok: false, error: "Percentage discounts cannot exceed 100%." };
      }
      const validFrom = updates.validFrom || "";
      const validUntil = updates.validUntil || "";
      if (validFrom && validUntil && validFrom > validUntil) {
        return { ok: false, error: "The end date must be on or after the start date." };
      }
      const minBookingValue = Number(updates.minBookingValue || 0);
      const maxDiscount =
        updates.maxDiscount === "" || updates.maxDiscount == null
          ? null
          : Number(updates.maxDiscount);
      if (!Number.isFinite(minBookingValue) || minBookingValue < 0) {
        return { ok: false, error: "Minimum booking value must be a non-negative amount." };
      }
      if (maxDiscount != null && (!Number.isFinite(maxDiscount) || maxDiscount < 0)) {
        return { ok: false, error: "Maximum discount must be a non-negative amount." };
      }

      const payload = {
        ...updates,
        code: cleanCode,
        value,
        maxDiscount,
        minBookingValue,
        validFrom,
        validUntil,
      };

      try {
        const data = await adminFetch(`/admin/coupons/${encodeURIComponent(code)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        const savedCoupon = data?.coupon;
        setCoupons((prev) =>
          prev.map((coupon) =>
            coupon.code === code ? savedCoupon || { ...coupon, ...payload } : coupon
          )
        );
        addAuditLog(actorRole, "COUPON_UPDATED", cleanCode, `Updated coupon ${cleanCode}.`);
        return { ok: true, coupon: savedCoupon };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to update coupon.",
        };
      }
    },
    [coupons, adminFetch, addAuditLog]
  );

  const deleteCoupon = useCallback(
    async (code, actorRole = "admin") => {
      if (!coupons.some((coupon) => coupon.code === code)) {
        return { ok: false, error: "Coupon not found." };
      }
      try {
        await adminFetch(`/admin/coupons/${encodeURIComponent(code)}`, {
          method: "DELETE",
        });
        setCoupons((prev) => prev.filter((coupon) => coupon.code !== code));
        addAuditLog(actorRole, "COUPON_DELETED", code, `Deleted coupon ${code}.`);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to delete coupon.",
        };
      }
    },
    [coupons, adminFetch, addAuditLog]
  );

  const toggleCouponStatus = useCallback(
    async (code, actorRole = "admin") => {
      try {
        const data = await adminFetch(`/admin/coupons/${encodeURIComponent(code)}/toggle`, {
          method: "PATCH",
        });
        const updated = data?.coupon;
        setCoupons((prev) =>
          prev.map((c) => (c.code === code ? updated || { ...c, active: !c.active } : c))
        );
        addAuditLog(actorRole, "COUPON_TOGGLED", code, `Toggled active state for coupon ${code}.`);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to toggle coupon status.",
        };
      }
    },
    [adminFetch, addAuditLog]
  );

  const getPricingForVehicle = useCallback(
    (vehicle, hours = durationHours, helmets = helmetCount, bookingDate = pickupDate) => {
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
        pickupDate: bookingDate,
      });
    },
    [durationHours, helmetCount, couponCode, coupons, pickupDate]
  );

  const createBooking = useCallback(
    (vehicle, overrides = {}) => {
      const targetVehicle =
        vehicles.find((v) => v.id === vehicle?.id) || vehicle || vehicles[0] || null;
      if (!targetVehicle) {
        return { error: "No vehicle selected." };
      }
      const slotDate = overrides.pickupDate || pickupDate;
      const slotTime = overrides.pickupTime || pickupTime;
      const hrs = Math.max(1, Number(overrides.durationHours ?? durationHours) || 1);
      const helmets = Math.max(0, Number(overrides.helmetCount ?? helmetCount) || 0);
      const hub = hubs.find((h) => h.id === (overrides.hubId || targetVehicle.hubId)) || selectedHub;

      const availability = checkVehicleAvailability(targetVehicle, slotDate, slotTime, hrs);
      if (!availability.available) {
        return { error: availability.reason };
      }

      const pricing = getPricingForVehicle(targetVehicle, hrs, helmets, slotDate);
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
        paymentStatus: "Paid",
        paymentRefunds: [],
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
        couponCode: pricing.discount > 0 ? couponCode : "",
        bookingHistory: [],
      };

      setRides((prev) => [newRide, ...prev]);
      if (pricing.discount > 0 && couponCode) {
        const appliedCode = couponCode.trim().toUpperCase();
        setCoupons((prev) =>
          prev.map((coupon) =>
            coupon.code === appliedCode
              ? { ...coupon, usageCount: (coupon.usageCount || 0) + 1 }
              : coupon
          )
        );
      }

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
      couponCode,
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
    (rideId, reason = "Booking cancelled", actorRole = "customer") => {
      let refundedRide = null;
      setRides((prev) =>
        prev.map((ride) => {
          if (ride.id !== rideId) return ride;
          const { refundableTotal } = previewCancellationRefund(ride);
          const historyEntry = {
            id: `HST-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            action: "Cancelled",
            reason,
            actorRole,
            createdAt: new Date().toLocaleString(),
          };
          refundedRide = {
            ...ride,
            status: "Cancelled",
            depositStatus: "Refunded",
            refundAmount: refundableTotal,
            paymentStatus: "Refunded",
            paymentRefundedAmount: Math.max(ride.paymentRefundedAmount || 0, refundableTotal),
            paymentRefunds: [
              ...(ride.paymentRefunds || []),
              {
                id: `REF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                amount: refundableTotal,
                reason,
                createdAt: historyEntry.createdAt,
                type: "Cancellation",
              },
            ],
            bookingHistory: [...(ride.bookingHistory || []), historyEntry],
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
    async (rideId, updates, actorRole = "admin") => {
      const reason = String(updates.reason || updates.note || "").trim();
      if (!reason) return { ok: false, error: "A reason is required for booking changes." };
      const nextStatusRaw = String(updates.status || "confirmed").trim().toLowerCase().replace(/\s+/g, "_");
      let pickupAt = updates.pickupAt;
      let dropAt = updates.dropAt;
      if (!pickupAt && updates.pickupDate && updates.pickupTime) {
        const parsedPickup = new Date(`${updates.pickupDate}T${updates.pickupTime}:00`);
        if (!Number.isNaN(parsedPickup.getTime())) {
          pickupAt = parsedPickup.toISOString();
          if (!dropAt && Number(updates.durationHours) > 0) {
            dropAt = new Date(parsedPickup.getTime() + Number(updates.durationHours) * 3600000).toISOString();
          }
        }
      }
      const matchedHub = HUB_LOCATIONS.find(
        (h) => h.id === updates.hubId || h.name === updates.hub
      );
      const resolvedHub = updates.hub || matchedHub?.name || updates.hubId;
      try {
        const data = await adminFetch(`/admin/bookings/${rideId}`, {
          method: "PATCH",
          body: JSON.stringify({
            hub: resolvedHub,
            vehicleId: updates.vehicleId,
            pickupAt,
            dropAt,
            status: nextStatusRaw,
            adjustmentAmount: updates.adjustmentAmount,
            reason,
          }),
        });
        if (!data?.booking) {
          return { ok: false, error: "Server did not return updated booking details." };
        }
        const normalized = normalizeBackendBooking(data.booking);
        setRides((prev) => prev.map((r) => (r.id === rideId ? normalized : r)));
        addAuditLog(actorRole, "BOOKING_MANUAL_OVERRIDE", rideId, `Booking updated (${nextStatusRaw}). Reason: ${reason}`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to update booking." };
      }
    },
    [adminFetch, addAuditLog]
  );

  const adminCancelBooking = useCallback(
    async (rideId, reason, actorRole = "admin") => {
      const cleanReason = String(reason || "").trim();
      if (!cleanReason) return { ok: false, error: "A cancellation reason is required." };
      try {
        const data = await adminFetch(`/admin/bookings/${rideId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "cancelled" }),
        });
        if (data?.booking) {
          const normalized = normalizeBackendBooking(data.booking);
          setRides((prev) => prev.map((r) => (r.id === rideId ? normalized : r)));
        }
        addAuditLog(actorRole, "BOOKING_CANCELLED", rideId, cleanReason);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to cancel booking." };
      }
    },
    [adminFetch, addAuditLog]
  );

  const reviewBookingExtension = useCallback(
    async (rideId, action, actorRole = "admin") => {
      try {
        const data = await adminFetch(`/admin/bookings/${rideId}/extension`, {
          method: "PATCH",
          body: JSON.stringify({ action }),
        });
        if (data?.booking) {
          const normalized = normalizeBackendBooking(data.booking);
          setRides((prev) => prev.map((r) => (r.id === rideId ? normalized : r)));
        }
        addAuditLog(actorRole, `EXTENSION_${String(action).toUpperCase()}`, rideId, `Extension ${action}.`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to review extension." };
      }
    },
    [adminFetch, addAuditLog]
  );

  const updateDepositRefundStatus = useCallback(
    async (rideId, status, amount, actorRole = "admin") => {
      try {
        const data = await adminFetch(`/admin/bookings/${rideId}/deposit-refund`, {
          method: "PATCH",
          body: JSON.stringify({ status, amount }),
        });
        if (data?.booking) {
          const normalized = normalizeBackendBooking(data.booking);
          setRides((prev) => prev.map((r) => (r.id === rideId ? normalized : r)));
        }
        addAuditLog(actorRole, "DEPOSIT_REFUND_UPDATED", rideId, `Deposit refund set to ${status}.`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to update deposit refund." };
      }
    },
    [adminFetch, addAuditLog]
  );

  const updateRidePaymentStatus = useCallback(
    async (rideId, status, reason = "", actorRole = "admin") => {
      if (!["Paid", "Pending", "Failed"].includes(status)) {
        return { ok: false, error: "Unsupported payment status." };
      }
      const ride = rides.find((item) => item.id === rideId);
      if (!ride) return { ok: false, error: "Booking not found." };
      const paymentId = ride.payment?._id;
      if (!paymentId) {
        return { ok: false, error: "No linked payment record found for this booking." };
      }
      try {
        const data = await adminFetch(`/payments/${paymentId}/status`, {
          method: "PATCH",
          body: JSON.stringify({
            status: status.toLowerCase(),
            note: String(reason || "").trim(),
          }),
        });
        setRides((prev) =>
          prev.map((item) =>
            item.id === rideId
              ? {
                  ...item,
                  paymentStatus: status,
                  payment: data?.payment || { ...(item.payment || {}), status: status.toLowerCase() },
                  paymentHistory: [
                    ...(item.paymentHistory || []),
                    { status, reason: String(reason || "").trim(), createdAt: new Date().toLocaleString() },
                  ],
                }
              : item
          )
        );
        addAuditLog(actorRole, "PAYMENT_STATUS_UPDATED", rideId, `Payment marked ${status}.${reason ? ` Reason: ${reason}` : ""}`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to update payment status." };
      }
    },
    [rides, adminFetch, addAuditLog]
  );

  const processPaymentRefund = useCallback(
    async (rideId, amount, reason, actorRole = "admin") => {
      const ride = rides.find((item) => item.id === rideId);
      if (!ride) return { ok: false, error: "Booking not found." };
      const cleanReason = String(reason || "").trim();
      const refundAmount = Number(amount);
      if (!cleanReason) return { ok: false, error: "A refund reason is required." };
      if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
        return { ok: false, error: "Refund amount must be greater than zero." };
      }
      const alreadyRefunded = Number(ride.paymentRefundedAmount || 0);
      const depositRefunded = Number(ride.depositSettlementRefunded || 0);
      const remainingRefundable = Math.max(
        0,
        Number(ride.totalPaid || 0) - alreadyRefunded - depositRefunded
      );
      if (refundAmount > remainingRefundable) {
        return { ok: false, error: `Refund cannot exceed the remaining paid balance of ₹${remainingRefundable}.` };
      }
      const paymentId = ride.payment?._id;
      if (!paymentId) {
        return { ok: false, error: "No linked payment record found for this booking." };
      }
      try {
        const data = await adminFetch(`/payments/${paymentId}/refund`, {
          method: "POST",
          body: JSON.stringify({ amount: refundAmount, note: cleanReason }),
        });
        const updatedRefundTotal = Number(data?.payment?.refundedAmount ?? alreadyRefunded + refundAmount);
        const isFullyRefunded =
          data?.payment?.status === "refunded" ||
          updatedRefundTotal + depositRefunded >= Number(ride.totalPaid || 0);
        const refundRecord = {
          id: `REF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          amount: refundAmount,
          reason: cleanReason,
          createdAt: new Date().toLocaleString(),
          type: "Manual",
        };
        setRides((prev) =>
          prev.map((item) =>
            item.id === rideId
              ? {
                  ...item,
                  payment: data?.payment || item.payment,
                  paymentRefundedAmount: updatedRefundTotal,
                  refundAmount: updatedRefundTotal,
                  paymentStatus: isFullyRefunded ? "Refunded" : "Partially Refunded",
                  paymentRefunds: [...(item.paymentRefunds || []), refundRecord],
                }
              : item
          )
        );
        addAuditLog(actorRole, "PAYMENT_REFUNDED", rideId, `Refund ₹${refundAmount} processed. Reason: ${cleanReason}`);
        return {
          ok: true,
          refund: refundRecord,
          remainingRefundable: Math.max(
            0,
            Number(ride.totalPaid || 0) - updatedRefundTotal - depositRefunded
          ),
        };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to process refund." };
      }
    },
    [rides, adminFetch, addAuditLog]
  );

  const settleBookingDeposit = useCallback(
    async (rideId, { damageDeduction = 0, overdueMinutes, note = "" }, actorRole = "support") => {
      const target = rides.find((r) => r.id === rideId);
      if (!target) return { ok: false, error: "Booking not found." };
      if (target.depositStatus !== "Held") {
        return { ok: false, error: "This security deposit has already been settled." };
      }
      if (!String(note || "").trim()) return { ok: false, error: "A settlement reason is required." };
      if (!Number.isFinite(Number(damageDeduction)) || Number(damageDeduction) < 0) {
        return { ok: false, error: "Damage deduction must be a non-negative amount." };
      }
      if (overdueMinutes != null && (!Number.isFinite(Number(overdueMinutes)) || Number(overdueMinutes) < 0)) {
        return { ok: false, error: "Late minutes must be a non-negative number." };
      }

      const bill = calculateFinalRideBill(target, {
        overdueMinutes: overdueMinutes != null ? Number(overdueMinutes) : target.overdueMinutes,
        damageDeduction: Number(damageDeduction || 0),
      });

      const paymentId = target.payment?._id;
      if (!paymentId) {
        return { ok: false, error: "No linked payment record found for this booking." };
      }

      try {
        const data = await adminFetch(`/payments/${paymentId}/settle-deposit`, {
          method: "PATCH",
          body: JSON.stringify({
            lateFeeDeducted: bill.lateFee,
            damageFeeDeducted: bill.damageDeduction,
            note: String(note || "").trim(),
          }),
        });

        setRides((prev) =>
          prev.map((r) =>
            r.id === rideId
              ? {
                  ...r,
                  payment: data?.payment || r.payment,
                  status: r.status === "Confirmed" ? "Confirmed" : "Completed",
                  overdueMinutes: bill.lateBreakdown.overdueMinutes,
                  lateFee: bill.lateFee,
                  damageDeduction: bill.damageDeduction,
                  depositStatus: bill.depositStatus,
                  refundAmount: bill.depositRefundable,
                  depositSettlementRefunded: bill.depositRefundable,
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
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to settle security deposit." };
      }
    },
    [rides, adminFetch, pushNotification, addAuditLog]
  );

  const createSupportTicket = useCallback(
    async ({ rideId, customerName, category, subject, description, priority = "Normal" }) => {
      const cleanSubject = String(subject || "").trim();
      if (!cleanSubject) return { ok: false, error: "Ticket subject is required." };
      try {
        const data = await adminFetch("/admin/support", {
          method: "POST",
          body: JSON.stringify({
            rideId: rideId || "GENERAL",
            customerName: customerName || "Customer",
            category: category || "General Support",
            subject: cleanSubject,
            description: description?.trim() || "",
            priority: ["High", "Normal", "Low"].includes(priority) ? priority : "Normal",
          }),
        });
        const ticket = normalizeSupportTicket(data?.ticket);
        if (ticket) {
          setSupportTickets((prev) => [ticket, ...prev]);
          addAuditLog("support", "SUPPORT_TICKET_CREATED", ticket.id, `Created support ticket: ${cleanSubject}`);
        }
        return { ok: true, ticket };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to create support ticket." };
      }
    },
    [adminFetch, normalizeSupportTicket, addAuditLog]
  );

  const replySupportTicket = useCallback(
    async (ticketId, message, actorRole = "support") => {
      const text = String(message || "").trim();
      if (!text) return { ok: false, error: "Reply cannot be empty." };
      const ticket = supportTickets.find((item) => item.id === ticketId);
      if (!ticket) return { ok: false, error: "Support ticket not found." };
      try {
        const data = await adminFetch(`/admin/support/${ticketId}/reply`, {
          method: "PATCH",
          body: JSON.stringify({ text }),
        });
        const updated = normalizeSupportTicket(data?.ticket);
        if (updated) {
          setSupportTickets((prev) =>
            prev.map((item) => (item.id === ticketId ? updated : item))
          );
        }
        addAuditLog(actorRole, "SUPPORT_REPLY_ADDED", ticketId, `Added support reply to ${ticketId}.`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to send support reply." };
      }
    },
    [supportTickets, adminFetch, normalizeSupportTicket, addAuditLog]
  );

  const updateSupportTicket = useCallback(
    async (ticketId, updates, actorRole = "support") => {
      if (!["Open", "In Progress", "Resolved"].includes(updates.status)) {
        return { ok: false, error: "Unsupported support ticket status." };
      }
      if (!["High", "Normal", "Low"].includes(updates.priority)) {
        return { ok: false, error: "Unsupported support ticket priority." };
      }
      if (!supportTickets.some((ticket) => ticket.id === ticketId)) {
        return { ok: false, error: "Support ticket not found." };
      }
      try {
        const data = await adminFetch(`/admin/support/${ticketId}`, {
          method: "PATCH",
          body: JSON.stringify(updates),
        });
        const updated = normalizeSupportTicket(data?.ticket);
        if (updated) {
          setSupportTickets((prev) =>
            prev.map((ticket) => (ticket.id === ticketId ? updated : ticket))
          );
        }
        addAuditLog(
          actorRole,
          "SUPPORT_TICKET_UPDATED",
          ticketId,
          `Ticket set to ${updates.status} / ${updates.priority}.${updates.resolutionNote ? ` ${updates.resolutionNote}` : ""}`
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to update support ticket." };
      }
    },
    [supportTickets, adminFetch, normalizeSupportTicket, addAuditLog]
  );

  const resolveSupportTicket = useCallback(
    async (ticketId, { status = "Resolved", resolutionNote = "", refundAdjustment = 0 }, actorRole = "support") => {
      if (!String(resolutionNote || "").trim()) {
        return { ok: false, error: "A resolution note is required." };
      }
      const targetTicket = supportTickets.find((t) => t.id === ticketId);
      if (!targetTicket) return { ok: false, error: "Support ticket not found." };
      const extraRefund = Math.max(0, Number(refundAdjustment || 0));

      try {
        const data = await adminFetch(`/admin/support/${ticketId}`, {
          method: "PATCH",
          body: JSON.stringify({
            status,
            resolutionNote,
            refundAdjustment: extraRefund,
          }),
        });
        const updated = normalizeSupportTicket(data?.ticket);
        if (updated) {
          setSupportTickets((prev) =>
            prev.map((t) => (t.id === ticketId ? updated : t))
          );
        }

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
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to resolve support ticket." };
      }
    },
    [supportTickets, adminFetch, normalizeSupportTicket, pushNotification, addAuditLog]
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
        vehiclesLoading,
        bookingsLoading,
        apiError,
        refreshVehicles,
        refreshBookings,
        selectedVehicle,
        setSelectedVehicle,
        toggleVehicleAvailability,
        toggleVehicleMaintenance,
        setVehicleStatus,
        addVehicle,
        updateVehicle,
        deleteVehicle,
        updateVehicleHourlyRate,
        updateVehiclePricing,
        updateRideFleetInspection,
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
        updateCoupon,
        deleteCoupon,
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
        reviewBookingExtension,
        updateDepositRefundStatus,
        updateRidePaymentStatus,
        processPaymentRefund,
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
        replySupportTicket,
        updateSupportTicket,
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
