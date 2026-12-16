/**
 * Local-date & time helpers to enforce today's local date (YYYY-MM-DD) and
 * non-past local times across all MotoRide date/time/datetime-local inputs.
 */

export function getTodayLocalDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getNowLocalTimeStr() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function toLocalDatetimeInputStr(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function clampNotPastDate(dateStr, minDateStr = getTodayLocalDateStr()) {
  if (!dateStr) return "";
  return dateStr < minDateStr ? minDateStr : dateStr;
}

export function clampNotPastTimeForDate(dateStr, timeStr) {
  if (!timeStr) return "";
  if (dateStr === getTodayLocalDateStr()) {
    const nowTime = getNowLocalTimeStr();
    return timeStr < nowTime ? nowTime : timeStr;
  }
  return timeStr;
}
