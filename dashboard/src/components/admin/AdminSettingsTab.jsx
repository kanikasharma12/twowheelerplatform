import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { DEFAULT_BRANDING, useBranding } from "../../context/BrandingContext";
import { API_ROOT } from "../../utils/apiBase";
import { recordAdminAudit } from "../../utils/auditLog";

const SETTINGS_STORAGE_KEY = "motoride_admin_settings_v2";

const BACKEND_KEYS = [
  "hubAddress",
  "primaryHubCity",
  "hubState",
  "hubPostalCode",
  "hubCountry",
  "hubLat",
  "hubLng",
  "brandName",
  "tagline",
  "brandLogo",
  "supportEmail",
  "supportPhone",
  "websiteUrl",
  "operatingHours",
  "timezone",
  "currency",
  "dateFormat",
  "financialYearStart",
  "defaultHourlyRate",
  "defaultDailyRate",
  "defaultSecurityDeposit",
  "defaultLateFeePerHour",
  "gracePeriodMinutes",
  "gstPercentage",
  "escalationEmail",
  "requireKycBeforeRide",
  "allowInstantBooking",
  "emailOtpEnabled",
  "whatsappNotificationsEnabled",
  "whatsappSenderNote",
  "maintenanceNotice",
];

const DEFAULT_SETTINGS = {
  // Profile
  profileName: "System Admin",
  profileEmail: "admin@motoride.in",
  profilePhone: "+91 98765 43210",
  profileRole: "Operations Administrator",
  profileBio: "Managing MotoRide fleet operations, rider KYC approvals, and hub availability.",
  profileAvatar: "",

  // Hub & Location
  hubAddress: "SCO 123, Green Park, Mohali",
  primaryHubCity: "Chandigarh",
  hubState: "Punjab",
  hubPostalCode: "160055",
  hubCountry: "India",
  hubLat: "",
  hubLng: "",

  // General (Platform)
  brandName: "MotoRide",
  tagline: "Two-Wheeler Rentals Across India",
  brandLogo: "",
  supportPhone: "+91 98765 43210",
  supportEmail: "ops-support@motoride.in",
  websiteUrl: "https://twowheelerplatformwp.vercel.app",
  operatingHours: "06:00 AM – 11:00 PM IST",
  timezone: "Asia/Kolkata",
  currency: "INR",
  dateFormat: "dd/MM/yyyy",
  financialYearStart: "April",

  // Rental & KYC
  defaultHourlyRate: 49,
  defaultDailyRate: 499,
  defaultSecurityDeposit: 1000,
  defaultLateFeePerHour: 75,
  gracePeriodMinutes: 15,
  gstPercentage: 5,
  escalationEmail: "escalations@motoride.in",
  requireKycBeforeRide: true,
  allowInstantBooking: true,
  emailOtpEnabled: true,
  whatsappNotificationsEnabled: false,
  whatsappSenderNote: "",
  maintenanceNotice: "",

  // Preferences
  displayLanguage: "English (India)",
};

const SETTINGS_TABS = [
  { id: "profile", label: "Profile" },
  { id: "location", label: "Hub & Location" },
  { id: "general", label: "General" },
  { id: "rental", label: "Rental & KYC" },
  { id: "branding", label: "Branding" },
  { id: "preferences", label: "Preferences" },
];

const TAB_KEYS = {
  profile: ["profileName", "profileEmail", "profilePhone", "profileRole", "profileBio", "profileAvatar"],
  location: ["hubAddress", "primaryHubCity", "hubState", "hubPostalCode", "hubCountry", "hubLat", "hubLng"],
  general: [
    "brandName",
    "tagline",
    "brandLogo",
    "supportPhone",
    "supportEmail",
    "websiteUrl",
    "operatingHours",
    "timezone",
    "currency",
    "dateFormat",
    "financialYearStart",
  ],
  rental: [
    "defaultHourlyRate",
    "defaultDailyRate",
    "defaultSecurityDeposit",
    "defaultLateFeePerHour",
    "gracePeriodMinutes",
    "gstPercentage",
    "escalationEmail",
    "requireKycBeforeRide",
    "allowInstantBooking",
    "emailOtpEnabled",
    "whatsappNotificationsEnabled",
    "whatsappSenderNote",
    "maintenanceNotice",
  ],
  preferences: ["displayLanguage"],
};

function loadCachedSettings(staffUser) {
  const base = {
    ...DEFAULT_SETTINGS,
    profileName: staffUser?.name || DEFAULT_SETTINGS.profileName,
    profileEmail: staffUser?.email || DEFAULT_SETTINGS.profileEmail,
    profilePhone: staffUser?.phone || DEFAULT_SETTINGS.profilePhone,
    profileAvatar: staffUser?.avatar || DEFAULT_SETTINGS.profileAvatar,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      profileAvatar: staffUser?.avatar || parsed?.profileAvatar || "",
    };
  } catch {
    return base;
  }
}

function renderTabIcon(tabId) {
  switch (tabId) {
    case "profile":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "location":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      );
    case "general":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.01 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    case "rental":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "branding":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
          <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
          <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
          <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
        </svg>
      );
    default:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
        </svg>
      );
  }
}

export default function AdminSettingsTab() {
  const { staffUser, staffToken, logoutStaff, updateStaffSessionProfile } = useAuth();
  const { branding, applyBranding } = useBranding();

  const [activeTab, setActiveTab] = useState("profile");
  const [savedSnapshot, setSavedSnapshot] = useState(() => loadCachedSettings(staffUser));
  const [form, setForm] = useState(() => loadCachedSettings(staffUser));
  const [brandingForm, setBrandingForm] = useState(() => ({ ...DEFAULT_BRANDING, ...branding }));
  const logoInputRef = useRef(null);
  const faviconInputRef = useRef(null);

  useEffect(() => {
    setBrandingForm({ ...DEFAULT_BRANDING, ...branding });
  }, [branding]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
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

  const staffUserRef = useRef(staffUser);
  useEffect(() => {
    staffUserRef.current = staffUser;
  }, [staffUser]);

  const fetchSettings = useCallback(
    async (signal) => {
      if (!staffToken) return;
      setLoading(true);
      try {
        const res = await fetch(`${API_ROOT}/admin/settings`, {
          headers: { Authorization: `Bearer ${staffToken}` },
          signal,
        });
        const data = await res.json().catch(() => null);
        if (res.status === 401 || res.status === 403) {
          logoutStaff?.();
          return;
        }
        if (!res.ok) {
          throw new Error(data?.message || `HTTP ${res.status}`);
        }
        const settings = data?.settings;
        if (!settings || signal?.aborted) return;

        const cached = loadCachedSettings(staffUserRef.current);
        const backendPatch = {};
        for (const key of BACKEND_KEYS) {
          if (settings[key] !== undefined) {
            backendPatch[key] = settings[key];
          }
        }
        const merged = { ...cached, ...backendPatch };
        setForm(merged);
        setSavedSnapshot(merged);
        setFeedback((prev) => (prev.retryable ? { type: "", text: "" } : prev));
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota errors
        }
      } catch (err) {
        if (err?.name === "AbortError" || signal?.aborted) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Could not load settings from server.";
        setFeedback({
          type: "error",
          text: `Could not sync platform settings (${message}). Showing cached defaults.`,
          retryable: true,
        });
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [staffToken, logoutStaff]
  );

  useEffect(() => {
    if (!staffToken) return undefined;
    const controller = new AbortController();
    fetchSettings(controller.signal);
    return () => controller.abort();
  }, [fetchSettings, staffToken]);

  const isGroupDirty = useMemo(() => {
    const keys = TAB_KEYS[activeTab] || [];
    return keys.some((key) => form[key] !== savedSnapshot[key]);
  }, [activeTab, form, savedSnapshot]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (feedback.text) setFeedback({ type: "", text: "" });
  };

  const handleImageFile = (fieldKey, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateField(fieldKey, reader.result);
        if (fieldKey === "profileAvatar") {
          updateStaffSessionProfile({ avatar: reader.result });
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDetectCoordinates = () => {
    if (!navigator.geolocation) {
      setFeedback({ type: "error", text: "Geolocation is not supported in this browser." });
      return;
    }
    setGeoLoading(true);
    setFeedback({ type: "", text: "" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          hubLat: pos.coords.latitude.toFixed(5),
          hubLng: pos.coords.longitude.toFixed(5),
        }));
        setGeoLoading(false);
        setFeedback({ type: "success", text: "Hub coordinates detected. Click Save Location to store them." });
      },
      () => {
        setGeoLoading(false);
        setFeedback({ type: "error", text: "Location permission denied or unavailable." });
      },
      { timeout: 8000 }
    );
  };

  const handleResetGroup = async () => {
    const keys = TAB_KEYS[activeTab] || [];
    const isBackendGroup =
      Boolean(staffToken) && (activeTab === "location" || activeTab === "general" || activeTab === "rental");

    if (!isBackendGroup) {
      setForm((prev) => {
        const next = { ...prev };
        for (const key of keys) {
          next[key] = DEFAULT_SETTINGS[key];
        }
        return next;
      });
      setFeedback({ type: "success", text: "Section defaults restored. Click Save to apply." });
      return;
    }

    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const response = await fetch(`${API_ROOT}/admin/settings/reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ group: activeTab }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Failed to reset settings (HTTP ${response.status})`);
      }

      const nextState = { ...form };
      if (data?.settings) {
        for (const key of BACKEND_KEYS) {
          if (data.settings[key] !== undefined) {
            nextState[key] = data.settings[key];
          }
        }
      }
      setForm(nextState);
      setSavedSnapshot(nextState);
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Ignore storage quota errors
      }
      setFeedback({ type: "success", text: `Reset ${activeTab} settings to defaults.` });
      recordAdminAudit({
        actor: staffUser?.name || "System Admin",
        category: "Settings",
        action: `Reset ${activeTab} platform settings`,
        details: "Restored schema defaults",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not reset settings on server.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setSaving(true);

    const normalized = {
      ...form,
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
      emailOtpEnabled: Boolean(form.emailOtpEnabled),
      whatsappNotificationsEnabled: Boolean(form.whatsappNotificationsEnabled),
      whatsappSenderNote: String(form.whatsappSenderNote || "").trim(),
      maintenanceNotice: String(form.maintenanceNotice || "").trim(),
    };

    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }

    if (activeTab === "preferences") {
      setForm(normalized);
      setSavedSnapshot(normalized);
      setSaving(false);
      setFeedback({
        type: "success",
        text: "Preferences saved locally in this browser (until i18n is enabled).",
      });
      recordAdminAudit({
        actor: staffUser?.name || "System Admin",
        category: "Settings",
        action: "Updated display preferences (local)",
        details: normalized.displayLanguage,
      });
      return;
    }

    if (activeTab === "profile") {
      if (!staffToken) {
        setForm(normalized);
        setSavedSnapshot(normalized);
        updateStaffSessionProfile({
          name: normalized.profileName,
          phone: normalized.profilePhone,
          avatar: normalized.profileAvatar || "",
        });
        setSaving(false);
        setFeedback({ type: "success", text: "Profile details saved locally." });
        return;
      }

      try {
        const response = await fetch(`${API_ROOT}/admin/account/profile`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${staffToken}`,
          },
          body: JSON.stringify({
            name: String(normalized.profileName || "").trim(),
            phone: String(normalized.profilePhone || "").trim(),
            avatar: String(normalized.profileAvatar || "").trim(),
          }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(data?.message || `Failed to update profile (HTTP ${response.status})`);
        }
        const nextState = {
          ...normalized,
          profileName: data?.user?.name || normalized.profileName,
          profilePhone: data?.user?.phone || normalized.profilePhone,
          profileAvatar:
            data?.user?.avatar !== undefined
              ? data.user.avatar
              : normalized.profileAvatar || "",
        };
        setForm(nextState);
        setSavedSnapshot(nextState);
        updateStaffSessionProfile({
          name: nextState.profileName,
          phone: nextState.profilePhone,
          avatar: nextState.profileAvatar || "",
        });
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextState));
        } catch {
          // Ignore storage quota errors
        }
        setFeedback({ type: "success", text: "Admin profile saved." });
        recordAdminAudit({
          actor: nextState.profileName || "System Admin",
          category: "Settings",
          action: "Updated admin profile",
          details: nextState.profileEmail,
        });
      } catch (err) {
        setFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Could not update admin profile.",
        });
      } finally {
        setSaving(false);
      }
      return;
    }

    if (activeTab === "branding") {
      try {
        const response = await fetch(`${API_ROOT}/settings/branding`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${staffToken}`,
          },
          body: JSON.stringify(brandingForm),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(data?.message || `Failed to save branding (HTTP ${response.status})`);
        }
        const saved = data?.branding || brandingForm;
        applyBranding(saved);
        setBrandingForm({ ...DEFAULT_BRANDING, ...saved });
        setFeedback({ type: "success", text: "Branding settings saved and applied." });
        recordAdminAudit({
          actor: staffUser?.name || "System Admin",
          category: "Settings",
          action: "Updated platform branding",
          details: `Primary: ${saved.primaryColor}, Sidebar: ${saved.sidebarStyle}`,
        });
      } catch (err) {
        setFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Could not save branding settings.",
        });
      } finally {
        setSaving(false);
      }
      return;
    }

    const groupKeys = TAB_KEYS[activeTab] || BACKEND_KEYS;
    const groupPayload = {};
    for (const key of groupKeys) {
      groupPayload[key] = normalized[key];
    }

    try {
      const response = await fetch(`${API_ROOT}/admin/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({ group: activeTab, data: groupPayload }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || `Failed to save settings (HTTP ${response.status})`);
      }

      const nextState = { ...normalized };
      if (data?.settings) {
        for (const key of BACKEND_KEYS) {
          if (data.settings[key] !== undefined) {
            nextState[key] = data.settings[key];
          }
        }
      }
      setForm(nextState);
      setSavedSnapshot(nextState);
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Ignore storage quota errors
      }
      setFeedback({
        type: "success",
        text: activeTab === "location" ? "Hub & location settings saved." : "Platform settings saved successfully.",
      });
      recordAdminAudit({
        actor: staffUser?.name || "System Admin",
        category: "Settings",
        action: `Saved ${activeTab} platform settings`,
        details: `Brand: ${nextState.brandName} · City: ${nextState.primaryHubCity}`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save settings to server.",
      });
    } finally {
      setSaving(false);
    }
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
      recordAdminAudit({
        actor: staffUser?.name || "System Admin",
        category: "Settings",
        action: "Updated admin account password",
        details: staffUser?.email || "admin@motoride.in",
      });
    } catch (err) {
      setPasswordFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update password.",
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const activeMeta = {
    profile: {
      title: "Profile & Account",
      subtitle: "Manage administrator profile details, avatar, and account password.",
      saveLabel: "Save Profile",
    },
    location: {
      title: "Hub & Location",
      subtitle: "Configure your primary MotoRide pickup hub address and city.",
      saveLabel: "Save Location",
    },
    general: {
      title: "General Platform",
      subtitle: "Brand identity, helpline contacts, website, and regional formatting.",
      saveLabel: "Save Changes",
    },
    rental: {
      title: "Rental & KYC Defaults",
      subtitle: "Set default pricing baselines, KYC enforcement, and booking buffer rules.",
      saveLabel: "Save Changes",
    },
    branding: {
      title: "Branding",
      subtitle: "Colors, logo & theme applied across the MotoRide platform.",
      saveLabel: "Save Branding",
    },
    preferences: {
      title: "Preferences",
      subtitle: "Configure local dashboard display preferences.",
      saveLabel: "Save Preferences",
    },
  }[activeTab];

  const avatarInitials = (form.profileName || "SA")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="mra-settings-layout">
      <nav className="mra-settings-nav" aria-label="Settings sections">
        {SETTINGS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`mra-settings-nav-btn${activeTab === tab.id ? " is-active" : ""}`}
            onClick={() => {
              setActiveTab(tab.id);
              setFeedback({ type: "", text: "" });
            }}
          >
            {renderTabIcon(tab.id)}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      <div className="mra-settings-content">
        <form className="mr-adm-panel" onSubmit={handleSave}>
          <div className="mra-settings-card-head">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                <h2 className="mr-adm-panel-title" style={{ margin: 0 }}>
                  {activeMeta.title}
                </h2>
                {isGroupDirty && <span className="mra-settings-dirty-pill">Unsaved changes</span>}
              </div>
              <p className="mr-adm-table-sub" style={{ marginTop: "0.25rem" }}>
                {activeMeta.subtitle}
              </p>
            </div>

            <div className="mra-actions">
              <button
                type="button"
                className="mr-adm-btn-secondary"
                onClick={handleResetGroup}
                disabled={saving || loading}
              >
                Reset Group
              </button>
              <button
                type="submit"
                className="mr-adm-btn-primary"
                disabled={saving || loading}
              >
                {saving ? "Saving..." : activeMeta.saveLabel}
              </button>
            </div>
          </div>

          {feedback.text && (
            <div
              className={`mra-settings-alert ${
                feedback.type === "error" ? "is-error" : "is-success"
              }`}
              role={feedback.type === "error" ? "alert" : "status"}
            >
              <div className="mra-settings-alert-main">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{ flexShrink: 0 }}
                >
                  {feedback.type === "error" ? (
                    <>
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </>
                  ) : (
                    <>
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </>
                  )}
                </svg>
                <span>{feedback.text}</span>
              </div>
              <div className="mra-settings-alert-actions">
                {feedback.type === "error" && feedback.retryable && (
                  <button
                    type="button"
                    className="mra-settings-alert-retry"
                    onClick={() => fetchSettings()}
                    disabled={loading}
                  >
                    {loading ? "Retrying..." : "Retry"}
                  </button>
                )}
                <button
                  type="button"
                  className="mra-settings-alert-close"
                  aria-label="Dismiss message"
                  onClick={() => setFeedback({ type: "", text: "" })}
                >
                  ×
                </button>
              </div>
            </div>
          )}

          {activeTab === "profile" && (
            <div className="mra-stack">
              <div className="mra-settings-media-row">
                <div className="mra-settings-avatar">
                  {form.profileAvatar ? (
                    <img src={form.profileAvatar} alt="Admin avatar preview" />
                  ) : (
                    avatarInitials || "SA"
                  )}
                </div>
                <div style={{ flex: "1 1 200px" }}>
                  <strong style={{ display: "block", fontSize: "0.9rem", color: "#0f172a" }}>
                    Admin Avatar
                  </strong>
                  <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                    PNG or JPG preview stored locally for your dashboard profile.
                  </span>
                </div>
                <div className="mra-actions">
                  <label className="mr-adm-btn-secondary" style={{ cursor: "pointer" }}>
                    Upload Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: "none" }}
                      onChange={(e) => handleImageFile("profileAvatar", e.target.files?.[0])}
                    />
                  </label>
                  {form.profileAvatar && (
                    <button
                      type="button"
                      className="mr-adm-btn-secondary"
                      onClick={() => {
                        updateField("profileAvatar", "");
                        updateStaffSessionProfile({ avatar: "" });
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Full Name</span>
                  <input
                    type="text"
                    value={form.profileName}
                    onChange={(e) => updateField("profileName", e.target.value)}
                    placeholder="System Admin"
                  />
                </label>
                <label className="mra-field">
                  <span>Email (read-only)</span>
                  <input
                    type="email"
                    readOnly
                    value={form.profileEmail}
                    style={{ backgroundColor: "#f8fafc", color: "#64748b", cursor: "not-allowed" }}
                    placeholder="admin@motoride.in"
                  />
                </label>
                <label className="mra-field">
                  <span>Phone</span>
                  <input
                    type="tel"
                    value={form.profilePhone}
                    onChange={(e) => updateField("profilePhone", e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </label>
                <label className="mra-field">
                  <span>Role / Designation (read-only)</span>
                  <input
                    type="text"
                    readOnly
                    value={form.profileRole}
                    style={{ backgroundColor: "#f8fafc", color: "#64748b", cursor: "not-allowed" }}
                    placeholder="Operations Administrator"
                  />
                </label>
                <label className="mra-field mra-field--full">
                  <span>Bio</span>
                  <textarea
                    rows={4}
                    value={form.profileBio}
                    onChange={(e) => updateField("profileBio", e.target.value)}
                    placeholder="Short admin role bio..."
                  />
                </label>
              </div>

              <div className="mra-settings-divider" style={{ paddingBottom: "0.25rem" }}>
                <div
                  className="mra-panel-heading"
                  style={{ flexWrap: "wrap", alignItems: "center", gap: "12px", marginBottom: 0 }}
                >
                  <div>
                    <h3 className="mr-adm-panel-title" style={{ fontSize: "0.96rem" }}>
                      Account Security
                    </h3>
                    <p className="mr-adm-table-sub">
                      Signed in as <strong>{staffUser?.email || "admin@motoride.in"}</strong> · Role:{" "}
                      <strong style={{ textTransform: "uppercase" }}>{staffUser?.role || "ADMIN"}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    className="mr-adm-btn-secondary"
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
              </div>
            </div>
          )}

          {activeTab === "location" && (
            <div className="mra-stack">
              <div className="mra-form-grid">
                <label className="mra-field mra-field--full">
                  <span>Default Hub Address</span>
                  <input
                    type="text"
                    value={form.hubAddress}
                    onChange={(e) => updateField("hubAddress", e.target.value)}
                    placeholder="SCO 123, Green Park, Mohali"
                  />
                </label>
              </div>

              <div className="mra-settings-grid--3">
                <label className="mra-field">
                  <span>City</span>
                  <input
                    type="text"
                    value={form.primaryHubCity}
                    onChange={(e) => updateField("primaryHubCity", e.target.value)}
                    placeholder="Chandigarh"
                  />
                </label>
                <label className="mra-field">
                  <span>State</span>
                  <input
                    type="text"
                    value={form.hubState}
                    onChange={(e) => updateField("hubState", e.target.value)}
                    placeholder="Punjab"
                  />
                </label>
                <label className="mra-field">
                  <span>Postal Code</span>
                  <input
                    type="text"
                    value={form.hubPostalCode}
                    onChange={(e) => updateField("hubPostalCode", e.target.value)}
                    placeholder="160055"
                  />
                </label>
              </div>

              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Country</span>
                  <input
                    type="text"
                    value={form.hubCountry}
                    onChange={(e) => updateField("hubCountry", e.target.value)}
                    placeholder="India"
                  />
                </label>
                <div className="mra-field">
                  <span>Coordinates</span>
                  <div className="mra-settings-geo-box">
                    <span style={{ fontSize: "0.8rem", color: "#475569", fontWeight: 500 }}>
                      {form.hubLat && form.hubLng
                        ? `${form.hubLat}, ${form.hubLng}`
                        : "Not detected"}
                    </span>
                    <button
                      type="button"
                      className="mr-adm-btn-secondary"
                      style={{ height: "32px", padding: "0 0.75rem", fontSize: "0.78rem" }}
                      onClick={handleDetectCoordinates}
                      disabled={geoLoading}
                    >
                      {geoLoading ? "Detecting..." : "Detect Current Coordinates"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "general" && (
            <div className="mra-stack">
              <div className="mra-settings-media-row">
                <div className="mra-settings-logo-box">
                  {form.brandLogo ? (
                    <img src={form.brandLogo} alt="Brand logo preview" />
                  ) : (
                    "MR"
                  )}
                </div>
                <div style={{ flex: "1 1 200px" }}>
                  <strong style={{ display: "block", fontSize: "0.9rem", color: "#0f172a" }}>
                    Brand Logo
                  </strong>
                  <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                    PNG, JPG, or SVG format. Stored locally for dashboard branding preview.
                  </span>
                </div>
                <div className="mra-actions">
                  <label className="mr-adm-btn-secondary" style={{ cursor: "pointer" }}>
                    Upload Logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml"
                      style={{ display: "none" }}
                      onChange={(e) => handleImageFile("brandLogo", e.target.files?.[0])}
                    />
                  </label>
                  {form.brandLogo && (
                    <button
                      type="button"
                      className="mr-adm-btn-secondary"
                      onClick={() => updateField("brandLogo", "")}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Brand Name</span>
                  <input
                    type="text"
                    value={form.brandName}
                    onChange={(e) => updateField("brandName", e.target.value)}
                    placeholder="MotoRide"
                  />
                </label>
                <label className="mra-field">
                  <span>Tagline</span>
                  <input
                    type="text"
                    title={form.tagline}
                    value={form.tagline}
                    onChange={(e) => updateField("tagline", e.target.value)}
                    placeholder="Two-Wheeler Rentals Across India"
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
                  <span>Support Email</span>
                  <input
                    type="email"
                    value={form.supportEmail}
                    onChange={(e) => updateField("supportEmail", e.target.value)}
                    placeholder="ops-support@motoride.in"
                  />
                </label>
                <label className="mra-field">
                  <span>Website URL</span>
                  <input
                    type="url"
                    title={form.websiteUrl}
                    value={form.websiteUrl}
                    onChange={(e) => updateField("websiteUrl", e.target.value)}
                    placeholder="https://twowheelerplatformwp.vercel.app"
                  />
                </label>
                <label className="mra-field">
                  <span>Operating Hours</span>
                  <input
                    type="text"
                    value={form.operatingHours}
                    onChange={(e) => updateField("operatingHours", e.target.value)}
                    placeholder="06:00 AM – 11:00 PM IST"
                  />
                </label>
                <label className="mra-field">
                  <span>Timezone</span>
                  <select
                    value={form.timezone}
                    onChange={(e) => updateField("timezone", e.target.value)}
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                  </select>
                </label>
                <label className="mra-field">
                  <span>Currency</span>
                  <select
                    value={form.currency}
                    onChange={(e) => updateField("currency", e.target.value)}
                  >
                    <option value="INR">₹ (INR)</option>
                    <option value="USD">$ (USD)</option>
                  </select>
                </label>
                <label className="mra-field">
                  <span>Date Format</span>
                  <select
                    value={form.dateFormat}
                    onChange={(e) => updateField("dateFormat", e.target.value)}
                  >
                    <option value="dd/MM/yyyy">dd/MM/yyyy</option>
                    <option value="MM/dd/yyyy">MM/dd/yyyy</option>
                    <option value="yyyy-MM-dd">yyyy-MM-dd</option>
                  </select>
                </label>
                <label className="mra-field">
                  <span>Financial Year Start</span>
                  <select
                    value={form.financialYearStart}
                    onChange={(e) => updateField("financialYearStart", e.target.value)}
                  >
                    <option value="April">April</option>
                    <option value="January">January</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {activeTab === "rental" && (
            <div className="mra-stack">
              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Default Hourly Rate (₹)</span>
                  <input
                    type="number"
                    min="1"
                    value={form.defaultHourlyRate}
                    onChange={(e) => updateField("defaultHourlyRate", e.target.value)}
                  />
                </label>
                <label className="mra-field">
                  <span>Default Daily Rate (₹)</span>
                  <input
                    type="number"
                    min="1"
                    value={form.defaultDailyRate}
                    onChange={(e) => updateField("defaultDailyRate", e.target.value)}
                  />
                </label>
                <label className="mra-field">
                  <span>Security Deposit (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.defaultSecurityDeposit}
                    onChange={(e) => updateField("defaultSecurityDeposit", e.target.value)}
                  />
                </label>
                <label className="mra-field">
                  <span>Late Fee / Hour (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.defaultLateFeePerHour}
                    onChange={(e) => updateField("defaultLateFeePerHour", e.target.value)}
                  />
                </label>
                <label className="mra-field">
                  <span>Booking Buffer / Grace Minutes</span>
                  <input
                    type="number"
                    min="0"
                    value={form.gracePeriodMinutes}
                    onChange={(e) => updateField("gracePeriodMinutes", e.target.value)}
                  />
                </label>
                <label className="mra-field">
                  <span>GST (%)</span>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={form.gstPercentage}
                    onChange={(e) => updateField("gstPercentage", e.target.value)}
                  />
                </label>
                <label className="mra-field mra-field--full">
                  <span>Support Escalation Email</span>
                  <input
                    type="email"
                    value={form.escalationEmail}
                    onChange={(e) => updateField("escalationEmail", e.target.value)}
                    placeholder="escalations@motoride.in"
                  />
                </label>
                <label className="mra-field mra-field--full">
                  <span>Rider Maintenance Notice (Optional)</span>
                  <input
                    type="text"
                    value={form.maintenanceNotice}
                    onChange={(e) => updateField("maintenanceNotice", e.target.value)}
                    placeholder="Optional maintenance banner for riders"
                  />
                </label>
              </div>

              <div className="mra-settings-divider" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.55rem", fontSize: "0.86rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.requireKycBeforeRide)}
                    onChange={(e) => updateField("requireKycBeforeRide", e.target.checked)}
                  />
                  Require verified KYC before ride handover
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.55rem", fontSize: "0.86rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.allowInstantBooking)}
                    onChange={(e) => updateField("allowInstantBooking", e.target.checked)}
                  />
                  Allow instant online booking &amp; Razorpay checkout
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.55rem", fontSize: "0.86rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.emailOtpEnabled)}
                    onChange={(e) => updateField("emailOtpEnabled", e.target.checked)}
                  />
                  Enable Email OTP verification for rider login
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.55rem", fontSize: "0.86rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.whatsappNotificationsEnabled)}
                    onChange={(e) => updateField("whatsappNotificationsEnabled", e.target.checked)}
                  />
                  Enable WhatsApp notifications for booking &amp; handover updates
                </label>
                <label className="mra-field" style={{ marginTop: "0.25rem" }}>
                  <span>WhatsApp Sender / Alert Note (Optional)</span>
                  <input
                    type="text"
                    value={form.whatsappSenderNote}
                    onChange={(e) => updateField("whatsappSenderNote", e.target.value)}
                    placeholder="e.g. MotoRide Official WhatsApp (+91 98765 43210)"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === "branding" && (
            <div className="mra-settings-fields">
              <div className="mra-branding-section">
                <h3 className="mr-adm-panel-title" style={{ fontSize: "0.95rem", marginBottom: "0.65rem" }}>
                  Theme Colors
                </h3>
                <div className="mra-branding-color-list">
                  {[
                    ["primaryColor", "Primary Color"],
                    ["secondaryColor", "Secondary Color"],
                    ["successColor", "Success Color"],
                    ["warningColor", "Warning Color"],
                    ["dangerColor", "Danger Color"],
                  ].map(([key, label]) => {
                    const colorVal = brandingForm[key] || DEFAULT_BRANDING[key];
                    return (
                      <div key={key} className="mra-branding-color-row">
                        <span className="mra-branding-color-label">{label}</span>
                        <div className="mra-branding-color-controls">
                          <span
                            className="mra-branding-swatch"
                            style={{ backgroundColor: colorVal }}
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            className="mra-branding-hex-input"
                            value={colorVal}
                            maxLength={7}
                            aria-label={`${label} hex value`}
                            onChange={(e) =>
                              setBrandingForm((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                          />
                          <input
                            type="color"
                            className="mra-branding-native-picker"
                            value={/^#([0-9a-fA-F]{6})$/.test(colorVal) ? colorVal : DEFAULT_BRANDING[key]}
                            aria-label={`Pick ${label}`}
                            onChange={(e) =>
                              setBrandingForm((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mra-branding-assets-grid">
                <div className="mra-branding-asset-card">
                  <div className="mra-branding-asset-head">
                    <strong>MotoRide Logo</strong>
                    <span>PNG, JPG, SVG (max 2 MB)</span>
                  </div>
                  <div className="mra-branding-asset-preview">
                    {brandingForm.logoUrl ? (
                      <img src={brandingForm.logoUrl} alt="MotoRide logo preview" />
                    ) : (
                      <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
                        Using default MotoRide mark
                      </span>
                    )}
                  </div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 2 * 1024 * 1024) {
                        setFeedback({ type: "error", text: "Logo file must be under 2 MB." });
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        setBrandingForm((prev) => ({ ...prev, logoUrl: String(reader.result || "") }));
                      reader.readAsDataURL(file);
                    }}
                  />
                  <div className="mra-branding-asset-actions">
                    <button
                      type="button"
                      className="mr-adm-btn-secondary"
                      onClick={() => logoInputRef.current?.click()}
                    >
                      Upload Logo
                    </button>
                    {brandingForm.logoUrl && (
                      <button
                        type="button"
                        className="mr-adm-btn-secondary"
                        onClick={() => setBrandingForm((prev) => ({ ...prev, logoUrl: "" }))}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="mra-branding-asset-card">
                  <div className="mra-branding-asset-head">
                    <strong>Favicon</strong>
                    <span>PNG, ICO, SVG (max 1 MB)</span>
                  </div>
                  <div className="mra-branding-asset-preview">
                    {brandingForm.faviconUrl ? (
                      <img src={brandingForm.faviconUrl} alt="Favicon preview" />
                    ) : (
                      <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
                        Using default MotoRide favicon
                      </span>
                    )}
                  </div>
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/png,image/x-icon,image/vnd.microsoft.icon,image/svg+xml"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 1024 * 1024) {
                        setFeedback({ type: "error", text: "Favicon file must be under 1 MB." });
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        setBrandingForm((prev) => ({ ...prev, faviconUrl: String(reader.result || "") }));
                      reader.readAsDataURL(file);
                    }}
                  />
                  <div className="mra-branding-asset-actions">
                    <button
                      type="button"
                      className="mr-adm-btn-secondary"
                      onClick={() => faviconInputRef.current?.click()}
                    >
                      Upload Favicon
                    </button>
                    {brandingForm.faviconUrl && (
                      <button
                        type="button"
                        className="mr-adm-btn-secondary"
                        onClick={() => setBrandingForm((prev) => ({ ...prev, faviconUrl: "" }))}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="mra-form-grid">
                <label className="mra-field">
                  <span>Sidebar Style</span>
                  <select
                    value={brandingForm.sidebarStyle}
                    onChange={(e) =>
                      setBrandingForm((prev) => ({ ...prev, sidebarStyle: e.target.value }))
                    }
                  >
                    <option value="default">Default (Standard)</option>
                    <option value="compact">Compact</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </label>

                <label className="mra-field">
                  <span>Login Page Background</span>
                  <select
                    value={brandingForm.loginBackground}
                    onChange={(e) =>
                      setBrandingForm((prev) => ({ ...prev, loginBackground: e.target.value }))
                    }
                  >
                    <option value="gradient">Gradient (Emerald)</option>
                    <option value="solid">Solid Clean</option>
                    <option value="image">Fleet Image</option>
                  </select>
                </label>

                <label className="mra-field mra-field--full">
                  <span>Footer Text</span>
                  <input
                    type="text"
                    value={brandingForm.footerText}
                    onChange={(e) =>
                      setBrandingForm((prev) => ({ ...prev, footerText: e.target.value }))
                    }
                    placeholder={DEFAULT_BRANDING.footerText}
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === "preferences" && (
            <div className="mra-stack">
              <div style={{ maxWidth: "420px", width: "100%" }}>
                <label className="mra-field">
                  <span>Display Language</span>
                  <select
                    value={form.displayLanguage}
                    onChange={(e) => updateField("displayLanguage", e.target.value)}
                  >
                    <option value="English (India)">English (India)</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Punjabi">Punjabi</option>
                  </select>
                </label>
              </div>
              <p style={{ margin: "0.75rem 0 0", fontSize: "0.8rem", color: "#64748b" }}>
                Note: Display language is stored locally in your browser localStorage for future localization support.
              </p>
            </div>
          )}
        </form>
      </div>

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
