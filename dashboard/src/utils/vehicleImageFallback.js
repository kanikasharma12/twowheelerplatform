import localBikeFallback from "../assets/hero.png";

export const VEHICLE_FALLBACK_IMAGE = localBikeFallback;

export function isRenderableImageSrc(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("./")) return true;
  if (/^data:image\/[a-zA-Z0-9.+-]+;/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function resolveVehicleImageSrc(value) {
  return isRenderableImageSrc(value) ? String(value).trim() : VEHICLE_FALLBACK_IMAGE;
}

export function handleVehicleImageError(event) {
  const img = event?.currentTarget;
  if (!img || img.dataset.fallbackApplied === "1") return;
  img.dataset.fallbackApplied = "1";
  img.src = VEHICLE_FALLBACK_IMAGE;
}
