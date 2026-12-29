/**
 * Shared helpers for Admin customer records, DL expiry alerts,
 * initials avatars, search filtering, and CSV export.
 */

export const KYC_STATUS_META = {
  verified: { label: "Verified", pillClass: "is-green", bg: "#dcfce7", color: "#166534", border: "#bbf7d0" },
  pending: { label: "Pending", pillClass: "is-amber", bg: "#fef3c7", color: "#92400e", border: "#fde68a" },
  rejected: { label: "Rejected", pillClass: "is-red", bg: "#fee2e2", color: "#991b1b", border: "#fecaca" },
  blocked: { label: "Blocked", pillClass: "is-slate", bg: "#1e293b", color: "#ffffff", border: "#334155" },
};

const AVATAR_TONES = [
  { bg: "#dcfce7", color: "#15803d", border: "#bbf7d0" },
  { bg: "#e0f2fe", color: "#0369a1", border: "#bae6fd" },
  { bg: "#fef3c7", color: "#b45309", border: "#fde68a" },
  { bg: "#ede9fe", color: "#6d28d9", border: "#ddd6fe" },
  { bg: "#fce7f3", color: "#be185d", border: "#fbcfe8" },
];

export function getInitials(name = "") {
  const parts = String(name || "MR")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "MR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getAvatarTone(seed = "") {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % AVATAR_TONES.length;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function hasApprovedDrivingLicense(rider) {
  const dl = String(rider?.drivingLicenceNo || rider?.drivingLicenseNumber || "").trim();
  if (!dl || dl.toLowerCase() === "dl pending") return false;
  const dlStatus = String(rider?.dlStatus || rider?.drivingLicenseStatus || "").toLowerCase();
  if (dlStatus && ["pending", "rejected", "missing"].includes(dlStatus)) return false;
  return true;
}

export function getKycMeta(status = "pending") {
  const key = String(status || "pending").toLowerCase();
  return KYC_STATUS_META[key] || KYC_STATUS_META.pending;
}

export function getLicenseExpiryMeta(expiryStr, referenceDate = new Date("2026-12-09T00:00:00")) {
  if (!expiryStr) {
    return { formatted: "Not Provided", status: "ok", badgeText: "" };
  }
  const parsed = new Date(`${expiryStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { formatted: String(expiryStr), status: "ok", badgeText: "" };
  }

  const formatted = parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const diffDays = Math.ceil((parsed.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { formatted, status: "expired", badgeText: "Expired" };
  }
  if (diffDays <= 45) {
    return { formatted, status: "expiring", badgeText: "Expiring Soon" };
  }
  return { formatted, status: "ok", badgeText: "" };
}

/**
 * Combines AuthContext registered riders with BookingContext rides so every customer record
 * has driving license details, KYC status, assigned Indian two-wheeler, and booking ID.
 */
export function buildAdminCustomerRecords(users = [], rides = []) {
  const safeUsers = Array.isArray(users) ? users : [];
  const safeRides = Array.isArray(rides) ? rides : [];

  return safeUsers.map((rider) => {
    const matchedRide = safeRides.find(
      (r) =>
        (r.customerId && r.customerId === rider.id) ||
        (r.customerEmail && rider.email && r.customerEmail.toLowerCase() === rider.email.toLowerCase()) ||
        (r.customerName && rider.name && r.customerName.toLowerCase() === rider.name.toLowerCase())
    );

    const bookingId = matchedRide?.id || "—";
    const assignedVehicle =
      matchedRide?.vehicle?.name || matchedRide?.vehicleName || "No active booking";
    const hubName = matchedRide?.hubName || "—";
    const rideStatus = matchedRide?.status || "None";
    const rideSlot = matchedRide
      ? `${matchedRide.pickupDate || "Today"}, ${matchedRide.pickupTime || "10:00"}`
      : "—";

    const dlReady = hasApprovedDrivingLicense(rider);
    const rawKycStatusKey = String(rider.kycStatus || "pending").toLowerCase();
    const effectiveKycStatusKey =
      rawKycStatusKey === "verified" && !dlReady ? "pending" : rawKycStatusKey;

    return {
      ...rider,
      userId: rider.id,
      customerName: rider.name || "Rider",
      phone: rider.phone || "—",
      email: rider.email || "—",
      drivingLicenceNo: rider.drivingLicenceNo || "DL Pending",
      dlReady,
      licenseExpiry: rider.licenseExpiry || "2028-06-30",
      kycStatusKey: effectiveKycStatusKey,
      bookingId,
      assignedVehicle,
      hubName,
      rideStatus,
      rideSlot,
    };
  });
}

export function filterCustomerRecords(records = [], query = "", kycFilter = "all") {
  const q = String(query || "").trim().toLowerCase();
  const statusFilter = String(kycFilter || "all").toLowerCase();

  return records.filter((row) => {
    const statusOk = statusFilter === "all" || row.kycStatusKey === statusFilter;
    if (!statusOk) return false;
    if (!q) return true;

    return (
      String(row.customerName).toLowerCase().includes(q) ||
      String(row.phone).toLowerCase().includes(q) ||
      String(row.email).toLowerCase().includes(q) ||
      String(row.drivingLicenceNo).toLowerCase().includes(q) ||
      String(row.bookingId).toLowerCase().includes(q) ||
      String(row.assignedVehicle).toLowerCase().includes(q)
    );
  });
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCustomerRecordsCsv(records = [], filename = "motoride-customer-records.csv") {
  const headers = [
    "Customer ID",
    "Full Name",
    "Phone Number",
    "Email Address",
    "Driving License No.",
    "License Expiry",
    "KYC Status",
    "Booking ID",
    "Assigned Vehicle",
    "Pickup Hub",
    "Ride Status",
  ];

  const rows = records.map((r) => [
    r.userId || r.id,
    r.customerName,
    r.phone,
    r.email,
    r.drivingLicenceNo,
    r.licenseExpiry,
    getKycMeta(r.kycStatusKey).label,
    r.bookingId,
    r.assignedVehicle,
    r.hubName,
    r.rideStatus,
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((cols) => cols.map(escapeCsvCell).join(",")),
  ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
