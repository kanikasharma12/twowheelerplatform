import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { API_ROOT } from "../../utils/apiBase";

const SETTINGS_STORAGE_KEY = "motoride_admin_settings_v1";

const DEFAULT_SETTINGS = {
  brandName: "MotoRide",
  tagline: "Two-Wheeler Rentals Across India",
  primaryHubCity: "Chandigarh",
  defaultHourlyRate: 49,
  defaultDailyRate: 499,
  defaultSecurityDeposit: 1000,
  defaultLateFeePerHour: 75,
  gracePeriodMinutes: 15,
  gstPercentage: 5,
  supportEmail: "ops-support@motoride.in",
  supportPhone: "+91 98765 43210",
  operatingHours: "06:00 AM – 11:00 PM IST",
  requireKycBeforeRide: true,
  allowInstantBooking: true,
  maintenanceNotice: "",
};

function loadCachedSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function AdminSettingsTab() {
  const { staffUser, staffToken } = useAuth();

  const [form, setForm] = useState(() => loadCachedSettings());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!passwordModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setPasswordModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [passwordModalOpen]);

  useEffect(() => {
    if (!staffToken) return undefined;
    let active = true;
    setLoading(true);

    fetch(`${API_ROOT}/admin/settings`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
        return data?.settings;
      })
      .then((settings) => {
        if (!active || !settings) return;
        const merged = { ...DEFAULT_SETTINGS, ...settings };
        setForm(merged);
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota errors
        }
      })
      .catch(() => {
        // Safe fallback to cached/default settings if backend endpoint is unavailable
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [staffToken]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setSaving(true);

    const payload = {
      brandName: String(form.brandName || "").trim() || "MotoRide",
      tagline: String(form.tagline || "").trim(),
      primaryHubCity: String(form.primaryHubCity || "").trim() || "Chandigarh",
      defaultHourlyRate: Math.max(1, Number(form.defaultHourlyRate) || 49),
      defaultDailyRate: Math.max(1, Number(form.defaultDailyRate) || 499),
      defaultSecurityDeposit: Math.max(0, Number(form.defaultSecurityDeposit) || 0),
      defaultLateFeePerHour: Math.max(0, Number(form.defaultLateFeePerHour) || 0),
      gracePeriodMinutes: Math.max(0, Number(form.gracePeriodMinutes) || 0),
      gstPercentage: Math.min(28, Math.max(0, Number(form.gstPercentage) || 0)),
      supportEmail: String(form.supportEmail || "").trim(),
      supportPhone: String(form.supportPhone || "").trim(),
      operatingHours: String(form.operatingHours || "").trim(),
      requireKycBeforeRide: Boolean(form.requireKycBeforeRide),
      allowInstantBooking: Boolean(form.allowInstantBooking),
      maintenanceNotice: String(form.maintenanceNotice || "").trim(),
    };

    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }

    if (!staffToken) {
      setSaving(false);
      setFeedback({ type: "success", text: "Settings saved locally." });
      return;
    }

    try {
      const response = await fetch(`${API_ROOT}/admin/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Failed to save settings (HTTP ${response.status})`);
      }
      if (data?.settings) {
        const merged = { ...DEFAULT_SETTINGS, ...data.settings };
        setForm(merged);
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota errors
        }
      }
      setFeedback({ type: "success", text: "Platform settings saved successfully." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save settings to server.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setForm(DEFAULT_SETTINGS);
    setFeedback({ type: "success", text: "Defaults restored in form. Click Save Settings to persist." });
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setPasswordFeedback({ type: "", text: "" });

    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      setPasswordFeedback({ type: "error", text: "Current and new password are required." });
      return;
    }
    if (passwordForm.newPassword.trim().length < 6) {
      setPasswordFeedback({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordFeedback({ type: "error", text: "New password and confirmation do not match." });
      return;
    }

    setPasswordSaving(true);
    try {
      const response = await fetch(`${API_ROOT}/admin/account/password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword.trim(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Failed to update password (HTTP ${response.status})`);
      }
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordFeedback({ type: "success", text: "Admin password updated successfully." });
    } catch (err) {
      setPasswordFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update password.",
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="mra-stack">
      <form className="mra-stack" onSubmit={handleSaveSettings}>
        {/* 1. General Platform / Brand Details */}
        <section className="mr-adm-panel">
          <div className="mra-panel-heading" style={{ flexWrap: "wrap", gap: "12px" }}>
            <div>
              <h2 className="mr-adm-panel-title">General Platform &amp; Brand Details</h2>
              <p className="mr-adm-table-sub">
                Configure MotoRide brand identity, primary operations city, and rider-facing notices.
              </p>
            </div>
            <div className="mra-actions">
              <button
                type="button"
                className="mr-adm-btn-secondary"
                onClick={handleResetDefaults}
                disabled={saving || loading}
              >
                Reset Defaults
              </button>
              <button
                type="submit"
                className="mr-adm-btn-primary"
                disabled={saving || loading}
              >
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </div>

          {feedback.text && (
            <p className={feedback.type === "error" ? "mra-error" : "mra-success"} role="status">
              {feedback.text}
            </p>
          )}

          <div className="mra-form-grid">
            <label className="mra-field">
              <span>Platform / Brand Name</span>
              <input
                type="text"
                required
                value={form.brandName}
                onChange={(e) => updateField("brandName", e.target.value)}
                placeholder="MotoRide"
              />
            </label>
            <label className="mra-field">
              <span>Brand Tagline</span>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => updateField("tagline", e.target.value)}
                placeholder="Two-Wheeler Rentals Across India"
              />
            </label>
            <label className="mra-field">
              <span>Primary Operations City</span>
              <input
                type="text"
                value={form.primaryHubCity}
                onChange={(e) => updateField("primaryHubCity", e.target.value)}
                placeholder="Chandigarh"
              />
            </label>
            <label className="mra-field">
              <span>Maintenance / Operational Notice (Optional)</span>
              <input
                type="text"
                value={form.maintenanceNotice}
                onChange={(e) => updateField("maintenanceNotice", e.target.value)}
                placeholder="e.g. Sunday morning hub sanitization 6–7 AM"
              />
            </label>
          </div>
        </section>

        {/* 2. Rental & Pricing Defaults */}
        <section className="mr-adm-panel">
          <div className="mra-panel-heading">
            <div>
              <h2 className="mr-adm-panel-title">Rental &amp; Pricing Defaults</h2>
              <p className="mr-adm-table-sub">
                Default rates, refundable deposit, late return penalty, grace period, and tax rules for new fleet additions.
              </p>
            </div>
          </div>

          <div className="mra-form-grid">
            <label className="mra-field">
              <span>Default Hourly Rate (₹)</span>
              <input
                type="number"
                min={1}
                value={form.defaultHourlyRate}
                onChange={(e) => updateField("defaultHourlyRate", Number(e.target.value))}
              />
            </label>
            <label className="mra-field">
              <span>Default Daily Rate (₹)</span>
              <input
                type="number"
                min={1}
                value={form.defaultDailyRate}
                onChange={(e) => updateField("defaultDailyRate", Number(e.target.value))}
              />
            </label>
            <label className="mra-field">
              <span>Default Security Deposit (₹)</span>
              <input
                type="number"
                min={0}
                value={form.defaultSecurityDeposit}
                onChange={(e) => updateField("defaultSecurityDeposit", Number(e.target.value))}
              />
            </label>
            <label className="mra-field">
              <span>Default Late Fee / Hour (₹)</span>
              <input
                type="number"
                min={0}
                value={form.defaultLateFeePerHour}
                onChange={(e) => updateField("defaultLateFeePerHour", Number(e.target.value))}
              />
            </label>
            <label className="mra-field">
              <span>Return Grace Period (Minutes)</span>
              <input
                type="number"
                min={0}
                value={form.gracePeriodMinutes}
                onChange={(e) => updateField("gracePeriodMinutes", Number(e.target.value))}
              />
            </label>
            <label className="mra-field">
              <span>GST (%)</span>
              <input
                type="number"
                min={0}
                max={28}
                value={form.gstPercentage}
                onChange={(e) => updateField("gstPercentage", Number(e.target.value))}
              />
            </label>
          </div>
        </section>

        {/* 3. Support & Operations Contact */}
        <section className="mr-adm-panel">
          <div className="mra-panel-heading">
            <div>
              <h2 className="mr-adm-panel-title">Support &amp; Operations Contact</h2>
              <p className="mr-adm-table-sub">
                Helpdesk contact details and rider booking policy toggles.
              </p>
            </div>
          </div>

          <div className="mra-form-grid">
            <label className="mra-field">
              <span>Operations Support Email</span>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => updateField("supportEmail", e.target.value)}
                placeholder="ops-support@motoride.in"
              />
            </label>
            <label className="mra-field">
              <span>Helpline Phone</span>
              <input
                type="text"
                value={form.supportPhone}
                onChange={(e) => updateField("supportPhone", e.target.value)}
                placeholder="+91 98765 43210"
              />
            </label>
            <label className="mra-field">
              <span>Hub Operating Hours</span>
              <input
                type="text"
                value={form.operatingHours}
                onChange={(e) => updateField("operatingHours", e.target.value)}
                placeholder="06:00 AM – 11:00 PM IST"
              />
            </label>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1.25rem",
              marginTop: "1rem",
              paddingTop: "0.85rem",
              borderTop: "1px solid #e2e8f0",
            }}
          >
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.86rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={Boolean(form.requireKycBeforeRide)}
                onChange={(e) => updateField("requireKycBeforeRide", e.target.checked)}
              />
              Require verified KYC before ride handover
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.86rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={Boolean(form.allowInstantBooking)}
                onChange={(e) => updateField("allowInstantBooking", e.target.checked)}
              />
              Allow instant online booking &amp; Razorpay checkout
            </label>
          </div>
        </section>
      </form>

      {/* 4. Admin Account & Security */}
      <section className="mr-adm-panel">
        <div className="mra-panel-heading" style={{ flexWrap: "wrap", gap: "12px", marginBottom: 0 }}>
          <div>
            <h2 className="mr-adm-panel-title">Admin Account &amp; Security</h2>
            <p className="mr-adm-table-sub">
              Signed in as <strong>{staffUser?.name || "System Admin"}</strong> ({staffUser?.email || "admin@motoride.in"}) · Role:{" "}
              <strong style={{ textTransform: "uppercase" }}>{staffUser?.role || "ADMIN"}</strong>
            </p>
          </div>
          <button
            type="button"
            className="mr-adm-btn-primary"
            onClick={() => {
              setPasswordFeedback({ type: "", text: "" });
              setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
              setPasswordModalOpen(true);
            }}
          >
            Change Password
          </button>
        </div>
        {passwordFeedback.type === "success" && !passwordModalOpen && (
          <p className="mra-success" role="status" style={{ marginTop: "0.75rem" }}>
            {passwordFeedback.text}
          </p>
        )}
      </section>

      {/* Change Password Modal */}
      {passwordModalOpen && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Change admin password"
          onClick={() => setPasswordModalOpen(false)}
        >
          <div
            className="mr-adm-modal"
            style={{ maxWidth: "460px", width: "100%", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div>
                <h3 style={{ margin: 0 }}>Change Admin Password</h3>
                <div className="mr-adm-cust-phone" style={{ marginTop: "0.2rem" }}>
                  {staffUser?.email || "admin@motoride.in"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="mr-adm-modal-close"
                aria-label="Close change password modal"
              >
                ×
              </button>
            </div>

            <form
              id="change-password-modal-form"
              onSubmit={handlePasswordChange}
              style={{ display: "flex", flexDirection: "column", gap: "0.75rem", margin: "0.75rem 0" }}
            >
              {passwordFeedback.text && (
                <p
                  className={passwordFeedback.type === "error" ? "mra-error" : "mra-success"}
                  role="status"
                  style={{ margin: 0 }}
                >
                  {passwordFeedback.text}
                </p>
              )}
              <label className="mra-field">
                <span>Current Password</span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                  }
                  placeholder="Enter current password"
                />
              </label>
              <label className="mra-field">
                <span>New Password</span>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                  }
                  placeholder="Minimum 6 characters"
                />
              </label>
              <label className="mra-field">
                <span>Confirm Password</span>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                  }
                  placeholder="Re-enter new password"
                />
              </label>
            </form>

            <div className="mr-adm-modal-foot">
              <button
                type="button"
                className="mr-adm-btn-secondary"
                onClick={() => setPasswordModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="change-password-modal-form"
                className="mr-adm-btn-primary"
                disabled={passwordSaving}
              >
                {passwordSaving ? "Updating..." : "Update Password"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
