/**
 * Image fallback helper for two-wheelers.
 * Falls back first to the bundled local two-wheeler photo (src/assets/hero.png)
 * and then to a soft-green SVG card so broken image icons never appear.
 */
import localBikeFallback from "../assets/hero.png";

const CATEGORY_THEMES = {
  scooter: { bg1: "#15803d", bg2: "#16a34a", pill: "#dcfce7", pillText: "#15803d", badge: "Scooter" },
  electric: { bg1: "#15803d", bg2: "#22c55e", pill: "#dcfce7", pillText: "#15803d", badge: "Electric" },
  commuter: { bg1: "#166534", bg2: "#16a34a", pill: "#dcfce7", pillText: "#166534", badge: "Commuter" },
  sports: { bg1: "#166534", bg2: "#16a34a", pill: "#dcfce7", pillText: "#166534", badge: "Sports" },
  cruiser: { bg1: "#065f46", bg2: "#10b981", pill: "#d1fae5", pillText: "#065f46", badge: "Cruiser" },
  touring: { bg1: "#065f46", bg2: "#10b981", pill: "#d1fae5", pillText: "#065f46", badge: "Touring" },
};

function resolveTheme(category = "", label = "") {
  const text = `${category} ${label}`.toLowerCase();
  if (text.includes("electric") || text.includes("ev") || text.includes("ather")) {
    return CATEGORY_THEMES.electric;
  }
  if (text.includes("touring") || text.includes("himalayan")) {
    return CATEGORY_THEMES.touring;
  }
  if (text.includes("sports") || text.includes("r15") || text.includes("duke")) {
    return CATEGORY_THEMES.sports;
  }
  if (text.includes("cruiser") || text.includes("classic") || text.includes("royal")) {
    return CATEGORY_THEMES.cruiser;
  }
  if (text.includes("commuter") || text.includes("pulsar") || text.includes("bike")) {
    return CATEGORY_THEMES.commuter;
  }
  return CATEGORY_THEMES.scooter;
}

export function getVehicleFallbackDataUrl(category = "Two-Wheeler", label = "MotoRide") {
  const theme = resolveTheme(category, label);
  const safeLabel = String(label || "MotoRide").slice(0, 28);
  const safeBadge = String(category || theme.badge).slice(0, 24);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f0fdf4"/>
        <stop offset="100%" stop-color="#dcfce7"/>
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#bg)"/>
    <circle cx="690" cy="90" r="120" fill="#16a34a" fill-opacity="0.08"/>
    <circle cx="110" cy="410" r="140" fill="#16a34a" fill-opacity="0.08"/>
    <rect x="300" y="135" rx="18" width="200" height="36" fill="${theme.pill}" stroke="#bbf7d0"/>
    <text x="400" y="159" fill="${theme.pillText}" font-family="system-ui, sans-serif" font-size="14" font-weight="800" text-anchor="middle">${safeBadge}</text>
    <text x="400" y="250" fill="#0f172a" font-family="system-ui, sans-serif" font-size="36" font-weight="800" text-anchor="middle">${safeLabel}</text>
    <text x="400" y="294" fill="#475569" font-family="system-ui, sans-serif" font-size="17" font-weight="600" text-anchor="middle">MotoRide Verified Fleet • Ready for Pickup</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function handleVehicleImageError(event, category, label) {
  const img = event?.currentTarget;
  if (!img) return;
  if (!img.dataset.fallbackApplied) {
    img.dataset.fallbackApplied = "1";
    img.src = localBikeFallback;
    return;
  }
  if (img.dataset.fallbackApplied === "1") {
    img.dataset.fallbackApplied = "2";
    img.src = getVehicleFallbackDataUrl(category, label);
  }
}
