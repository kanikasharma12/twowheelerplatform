/**
 * Local-date helpers to enforce today's local date (YYYY-MM-DD) as the minimum
 * selectable booking/search date across all MotoRide date inputs.
 */

export function getTodayLocalDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function clampNotPastDate(dateStr, minDateStr = getTodayLocalDateStr()) {
  if (!dateStr) return "";
  return dateStr < minDateStr ? minDateStr : dateStr;
}
