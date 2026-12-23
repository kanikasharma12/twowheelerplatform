const AUDIT_STORAGE_KEY = "motoride_admin_session_audit_v1";
const AUDIT_EVENT_NAME = "motoride-audit-updated";
const MAX_AUDIT_ENTRIES = 150;

export function readAdminAuditLogs() {
  try {
    const raw = sessionStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordAdminAudit({
  actor = "System Admin",
  category = "System",
  action = "",
  details = "",
}) {
  if (!action) return null;
  const entry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    actor: String(actor || "System Admin"),
    category: String(category || "System"),
    action: String(action),
    details: String(details || ""),
    source: "Session Activity",
  };
  try {
    const existing = readAdminAuditLogs();
    const next = [entry, ...existing].slice(0, MAX_AUDIT_ENTRIES);
    sessionStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(AUDIT_EVENT_NAME));
  } catch {
    // Ignore storage quota errors
  }
  return entry;
}

export function clearAdminAuditLogs() {
  try {
    sessionStorage.removeItem(AUDIT_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(AUDIT_EVENT_NAME));
  } catch {
    // Ignore storage errors
  }
}

export const AUDIT_LOG_EVENT = AUDIT_EVENT_NAME;
