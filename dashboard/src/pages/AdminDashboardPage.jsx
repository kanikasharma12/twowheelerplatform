/**
 * AdminDashboardPage.jsx — Executive Role-Based Admin & Operations Dashboard
 * Isolated under /admin/* without public site navbar/footer:
 * - Dark emerald sidebar (#0A1914) with MAIN / OPERATIONS / GROWTH sections & View Public Site link
 * - Top executive header bar (#F8FAFC) with live status pill, date selector, + Add Bike & View All Rides
 * - Overview KPIs, Operational Attention Queue, vertical Audit Trail, & upgraded Customers & Active Rides table
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useBooking } from "../context/BookingContext";
import { useBranding } from "../context/BrandingContext";
import { API_ROOT } from "../utils/apiBase";
import AdminOverviewTab from "../components/admin/AdminOverviewTab";
import AdminUsersKycTab from "../components/admin/AdminUsersKycTab";
import AdminVehiclesTab from "../components/admin/AdminVehiclesTab";
import AdminFleetOperationsTab from "../components/admin/AdminFleetOperationsTab";
import AdminPricingTab from "../components/admin/AdminPricingTab";
import AdminBookingManagementTab from "../components/admin/AdminBookingManagementTab";
import AdminPaymentManagementTab from "../components/admin/AdminPaymentManagementTab";
import AdminCouponManagementTab from "../components/admin/AdminCouponManagementTab";
import AdminReportsTab from "../components/admin/AdminReportsTab";
import AdminSettingsTab from "../components/admin/AdminSettingsTab";
import AdminSupportTab from "../components/admin/AdminSupportTab";
import AdminAuditLogsTab from "../components/admin/AdminAuditLogsTab";
import InvoiceModal from "../components/ride/InvoiceModal";
import {
  buildAdminCustomerRecords,
  exportCustomerRecordsCsv,
  filterCustomerRecords,
  getAvatarTone,
  getInitials,
  getKycMeta,
  getLicenseExpiryMeta,
} from "../utils/adminCustomerUtils";
import "./AdminDashboardPage.css";

const PUBLIC_SITE_URL =
  import.meta.env.VITE_PUBLIC_SITE_URL ||
  import.meta.env.VITE_CLIENT_URL ||
  (import.meta.env.DEV ? "http://localhost:5173" : "https://twowheelerplatformwp.vercel.app");

const SECTION_ORDER = [
  "MAIN",
  "FLEET & OPERATIONS",
  "BOOKINGS & FINANCE",
  "SUPPORT & SYSTEM",
];

const ALL_TABS = [
  {
    id: "overview",
    section: "MAIN",
    label: "Dashboard",
    headerTitle: "Operations Center",
    headerSub: "Real-time fleet, KYC, and booking overview",
    roles: ["admin", "fleet", "support"],
  },
  {
    id: "vehicles",
    section: "FLEET & OPERATIONS",
    label: "Vehicle Management",
    headerTitle: "Vehicle Management",
    headerSub: "Manage vehicle details, registration documents, insurance, and photos",
    roles: ["admin", "fleet"],
  },
  {
    id: "pricing",
    section: "FLEET & OPERATIONS",
    label: "Pricing Management",
    headerTitle: "Pricing Management",
    headerSub: "Configure hourly and daily rates, late fees, and security deposits",
    roles: ["admin"],
  },
  {
    id: "fleet",
    section: "FLEET & OPERATIONS",
    label: "Fleet Management",
    headerTitle: "Fleet Management",
    headerSub: "Manage availability, handover and return inspections, and maintenance",
    roles: ["admin", "fleet"],
  },
  {
    id: "bookings",
    section: "BOOKINGS & FINANCE",
    label: "Booking Management",
    headerTitle: "Booking Management",
    headerSub: "Booking operations and ride lifecycle tools",
    roles: ["admin", "support"],
  },
  {
    id: "payments",
    section: "BOOKINGS & FINANCE",
    label: "Payment Management",
    headerTitle: "Payment Management",
    headerSub: "Track rental payments, refunds, invoices, and deposit settlements",
    roles: ["admin"],
  },
  {
    id: "coupons",
    section: "BOOKINGS & FINANCE",
    label: "Coupon Management",
    headerTitle: "Coupon Management",
    headerSub: "Create offers, manage validity and usage, and control activation",
    roles: ["admin"],
  },
  {
    id: "reports",
    section: "BOOKINGS & FINANCE",
    label: "Reports",
    headerTitle: "Reports",
    headerSub: "Explore revenue, fleet utilisation, and customer analytics",
    roles: ["admin"],
  },
  {
    id: "users",
    section: "SUPPORT & SYSTEM",
    label: "User Management",
    headerTitle: "Users & KYC Verification",
    headerSub: "Approve driving licences, inspect documents, and manage rider profiles",
    roles: ["admin", "support"],
  },
  {
    id: "support",
    section: "SUPPORT & SYSTEM",
    label: "Support",
    headerTitle: "Support",
    headerSub: "Manage customer complaints, payment disputes, and support replies",
    roles: ["admin", "support"],
  },
  {
    id: "audit-logs",
    section: "SUPPORT & SYSTEM",
    label: "Audit Logs",
    headerTitle: "Audit Logs",
    headerSub: "Read-only session activity trail and loaded booking change history",
    roles: ["admin"],
  },
  {
    id: "settings",
    section: "SUPPORT & SYSTEM",
    label: "Settings",
    headerTitle: "Platform Settings",
    headerSub: "Manage brand details, rental pricing defaults, support contacts, and admin security",
    roles: ["admin"],
  },
];

function renderNavIcon(tabId) {
  if (tabId === "overview") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (tabId === "users") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (tabId === "vehicles") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 17h14l-1.5-6h-11L5 17Z" />
        <circle cx="7.5" cy="17.5" r="2.5" />
        <circle cx="16.5" cy="17.5" r="2.5" />
        <path d="M8 11 9.5 7h5L16 11" />
      </svg>
    );
  }
  if (tabId === "fleet") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="5.5" cy="17.5" r="3" />
        <circle cx="18.5" cy="17.5" r="3" />
        <path d="M9 17.5h6l-1.8-6.5H9.5" />
        <path d="M13.5 11h3.5l1.5 6.5" />
      </svg>
    );
  }
  if (tabId === "bookings") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    );
  }
  if (tabId === "payments") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
        <path d="M6 15h3" />
      </svg>
    );
  }
  if (tabId === "reports") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-5 5" />
      </svg>
    );
  }
  if (tabId === "support") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
      </svg>
    );
  }
  if (tabId === "settings") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
      </svg>
    );
  }
  if (tabId === "audit-logs") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

function getTabFromPath(pathname) {
  const cleanPath = pathname.replace(/^\/(admin\/)?/, "").toLowerCase();
  if (!cleanPath || cleanPath === "dashboard" || cleanPath === "overview") return "overview";
  if (cleanPath.startsWith("users") || cleanPath.startsWith("kyc")) return "users";
  if (cleanPath.startsWith("vehicles") || cleanPath.startsWith("vehicle-management")) return "vehicles";
  if (cleanPath.startsWith("fleet")) return "fleet";
  if (cleanPath.startsWith("pricing")) return "pricing";
  if (cleanPath.startsWith("bookings")) return "bookings";
  if (cleanPath.startsWith("payments")) return "payments";
  if (cleanPath.startsWith("coupons")) return "coupons";
  if (cleanPath.startsWith("reports")) return "reports";
  if (cleanPath.startsWith("support")) return "support";
  if (cleanPath.startsWith("audit-logs")) return "audit-logs";
  if (cleanPath.startsWith("settings")) return "settings";
  return "overview";
}

const PAGE_SIZES = [10, 25, 50];

export default function AdminDashboardPage() {
  const { staffUser, staffToken, logoutStaff, users, refreshUsers } = useAuth();
  const { branding } = useBranding();
  const bookingCtx = useBooking();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = getTabFromPath(location.pathname);
  const [dateWindow, setDateWindow] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRow, setSelectedRow] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    if (!passwordModalOpen) return undefined;
    const handleEsc = (event) => {
      if (event.key === "Escape") setPasswordModalOpen(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [passwordModalOpen]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const activeRole = staffUser?.role || "";
  const isAdmin = activeRole === "admin";
  const isAllowedRole = isAdmin;
  const todayLabel = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
  const visibleTabs = ALL_TABS.filter((tab) => isAdmin || tab.roles.includes(activeRole));
  const effectiveTab = visibleTabs.some((t) => t.id === activeTab)
    ? activeTab
    : visibleTabs[0]?.id || "overview";

  const groupedSections = SECTION_ORDER.filter((section) =>
    visibleTabs.some((t) => t.section === section)
  );

  const customerRows = useMemo(() => {
    const records = buildAdminCustomerRecords(users, bookingCtx?.rides);
    return filterCustomerRecords(records, searchQuery, kycFilter);
  }, [users, bookingCtx?.rides, searchQuery, kycFilter]);

  const totalPages = Math.max(1, Math.ceil(customerRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCustomerRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return customerRows.slice(start, start + pageSize);
  }, [customerRows, safePage, pageSize]);

  const startIndex = customerRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, customerRows.length);

  const handleSelectTab = (tabId, navState = null) => {
    setSidebarOpen(false);
    if (tabId === "overview") {
      navigate("/", navState ? { state: navState } : undefined);
    } else {
      navigate(`/${tabId}`, navState ? { state: navState } : undefined);
    }
  };

  const handleLogout = () => {
    logoutStaff();
    navigate("/login");
  };

  const handleRefreshDashboard = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.allSettled([
        bookingCtx?.refreshVehicles?.(),
        bookingCtx?.refreshBookings?.(),
        bookingCtx?.refreshSupportTickets?.(),
        refreshUsers?.(),
      ]);
    } finally {
      setIsRefreshing(false);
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
      bookingCtx?.addAuditLog?.(
        activeRole || "admin",
        "ADMIN_PASSWORD_UPDATED",
        staffUser?.email || "admin",
        "Updated admin account password"
      );
    } catch (err) {
      setPasswordFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update password.",
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const staffName = staffUser?.name || "Admin Lead";
  const staffInitials = getInitials(staffName);
  const staffAvatar = staffUser?.avatar || staffUser?.profileAvatar || "";

  if (!isAllowedRole) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="mr-adm-shell">
      {sidebarOpen && (
        <div
          className="mr-adm-sb-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      {/* Dark Emerald Left Sidebar (#0A1914) */}
      <aside
        className={`mr-adm-sidebar${sidebarOpen ? " is-open" : ""}${
          sidebarCollapsed ? " is-collapsed" : ""
        }${branding.sidebarStyle && branding.sidebarStyle !== "default" ? ` is-style-${branding.sidebarStyle}` : ""}`}
      >
        <div className="mr-adm-brand">
          <div className="mr-adm-brand-left">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt="MotoRide"
                className={`mr-adm-brand-logo-img${sidebarCollapsed ? " is-collapsed" : ""}`}
              />
            ) : (
              <span className="mr-adm-brand-ico" aria-hidden="true">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 28 28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="7" cy="19.5" r="3.5" />
                  <circle cx="21" cy="19.5" r="3.5" />
                  <path d="M10.5 19.5h7" />
                  <path d="M14 19.5v-8l4.5-3.5H21" />
                </svg>
              </span>
            )}
            {!sidebarCollapsed && (
              <div style={{ minWidth: 0 }}>
                <div className="mr-adm-brand-title">
                  Moto<span style={{ color: "#4ade80" }}>Ride</span>
                </div>
                <div className="mr-adm-brand-sub">Admin Operations</div>
              </div>
            )}
          </div>
          <button
            type="button"
            className="mr-adm-sb-collapse-btn"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setSidebarCollapsed((prev) => !prev)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {sidebarCollapsed ? (
                <polyline points="9 18 15 12 9 6" />
              ) : (
                <polyline points="15 18 9 12 15 6" />
              )}
            </svg>
          </button>
          <button
            type="button"
            className="mr-adm-sb-close"
            aria-label="Close navigation drawer"
            onClick={() => setSidebarOpen(false)}
          >
            ×
          </button>
        </div>

        <div className="mr-adm-sb-top">
          {groupedSections.map((sectionName) => (
            <div key={sectionName} className="mr-adm-nav-group">
              <div className="mr-adm-nav-heading">{sectionName}</div>
              {visibleTabs
                .filter((tab) => tab.section === sectionName)
                .map((tab) => {
                  const isActive = effectiveTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectTab(tab.id)}
                      className={`mr-adm-nav-btn ${isActive ? "is-active" : ""}`}
                      title={sidebarCollapsed ? tab.label : undefined}
                      aria-label={tab.label}
                    >
                      {renderNavIcon(tab.id)}
                      {!sidebarCollapsed && <span>{tab.label}</span>}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>

        <div className="mr-adm-sb-bottom">
          <div className="mr-adm-profile" title={sidebarCollapsed ? `${staffName} • ${activeRole.toUpperCase()}` : undefined}>
            <span className="mr-adm-avatar" aria-hidden="true">
              {staffAvatar ? (
                <img src={staffAvatar} alt={staffName} className="mr-adm-avatar-img" />
              ) : (
                staffInitials
              )}
            </span>
            {!sidebarCollapsed && (
              <div style={{ minWidth: 0 }}>
                <div className="mr-adm-profile-name">
                  {staffName} • {activeRole.toUpperCase()}
                </div>
                <div className="mr-adm-profile-role">
                  {staffUser?.email || "admin@motoride.in"}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Logout"
            title={sidebarCollapsed ? "Logout" : undefined}
            onClick={handleLogout}
            className="mr-adm-logout-btn"
          >
            {sidebarCollapsed ? "⏻" : "Logout"}
          </button>

          <a
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mr-adm-public-link"
            title={sidebarCollapsed ? "View Public Site" : undefined}
            aria-label="View Public Site"
          >
            {sidebarCollapsed ? "↗" : "← View Public Site"}
          </a>
        </div>
      </aside>

      {/* Main Executive Workspace */}
      <main className="mr-adm-main">
        {/* Clean Light Top Header Bar */}
        <header className="mr-adm-topbar">
          <div className="mr-adm-topbar-left">
            <div className="mr-adm-title-row">
              <button
                type="button"
                className="mr-adm-menu-toggle"
                aria-label="Open navigation menu"
                aria-expanded={sidebarOpen}
                onClick={() => setSidebarOpen(true)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>
              <h1 className="mr-adm-page-title">
                Operations Center
              </h1>
              <span className="mr-adm-live-pill">
                <span className="mr-adm-live-dot" aria-hidden="true" />
                Live
              </span>
              <span className="mr-adm-role-pill">{activeRole === "admin" ? "Admin" : activeRole}</span>
            </div>
            <p className="mr-adm-page-sub">
              Real-time fleet, KYC, and booking overview
            </p>
          </div>

          <div className="mr-adm-topbar-actions">
            {effectiveTab === "overview" && (
              <>
                <button
                  type="button"
                  className={`mr-adm-refresh-btn${isRefreshing ? " is-spinning" : ""}`}
                  onClick={handleRefreshDashboard}
                  disabled={isRefreshing}
                  aria-label="Refresh dashboard data"
                  title="Refresh data"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                    <polyline points="21 3 21 9 15 9" />
                  </svg>
                </button>

                <div className="mr-adm-date-wrap">
                  <span className="mr-adm-date-ico" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  </span>
                  <select
                    aria-label="Date range"
                    value={dateWindow}
                    onChange={(e) => setDateWindow(e.target.value)}
                    className="mr-adm-date-select"
                  >
                    <option value="all">All Time</option>
                    <option value="today">Today ({todayLabel})</option>
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                  </select>
                </div>
              </>
            )}

            {(isAdmin || activeRole === "support") && (
              <button
                type="button"
                onClick={() => handleSelectTab("bookings")}
                className="mr-adm-btn-secondary"
              >
                View All Rides
              </button>
            )}

            <div className="mr-adm-top-profile-wrap" ref={profileMenuRef}>
              <button
                type="button"
                className="mr-adm-top-profile-btn"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((prev) => !prev)}
              >
                <span className="mr-adm-top-profile-avatar" aria-hidden="true">
                  {staffAvatar ? (
                    <img src={staffAvatar} alt={staffName} className="mr-adm-avatar-img" />
                  ) : (
                    staffInitials
                  )}
                </span>
                <span className="mr-adm-top-profile-meta">
                  <span className="mr-adm-top-profile-name">{staffName}</span>
                  <span className="mr-adm-top-profile-role">{activeRole.toUpperCase()}</span>
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {profileMenuOpen && (
                <div className="mr-adm-top-profile-menu" role="menu" aria-label="Admin profile menu">
                  <div className="mr-adm-top-profile-head">
                    <span className="mr-adm-top-profile-avatar is-lg" aria-hidden="true">
                      {staffAvatar ? (
                        <img src={staffAvatar} alt={staffName} className="mr-adm-avatar-img" />
                      ) : (
                        staffInitials
                      )}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div className="mr-adm-top-menu-name">{staffName}</div>
                      <div className="mr-adm-top-menu-email">
                        {staffUser?.email || "admin@motoride.in"}
                      </div>
                      <span className="mr-adm-top-menu-badge">
                        {activeRole === "admin" ? "ADMIN" : activeRole.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="mr-adm-top-profile-list">
                    <button
                      type="button"
                      role="menuitem"
                      className="mr-adm-top-profile-item"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleSelectTab("settings");
                      }}
                    >
                      Profile Management
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="mr-adm-top-profile-item"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setPasswordFeedback({ type: "", text: "" });
                        setPasswordModalOpen(true);
                      }}
                    >
                      Change Password
                    </button>
                    {visibleTabs.some((t) => t.id === "audit-logs") && (
                      <button
                        type="button"
                        role="menuitem"
                        className="mr-adm-top-profile-item"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          handleSelectTab("audit-logs");
                        }}
                      >
                        Activity Logs
                      </button>
                    )}
                    <div className="mr-adm-top-profile-sep" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className="mr-adm-top-profile-item is-danger"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleLogout();
                      }}
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="mr-adm-body">
          {effectiveTab === "overview" && (
            <>
              <AdminOverviewTab
                dateWindow={dateWindow}
                onNavigateTab={(tabId) => handleSelectTab(tabId)}
              />

              {/* Customers & Active Rides Table */}
              <section className="mr-adm-panel" aria-label="Customers and Active Rides">
                <div className="mr-adm-table-head">
                  <div>
                    <h2 className="mr-adm-panel-title">
                      Customers &amp; Active Rides ({customerRows.length})
                    </h2>
                    <p className="mr-adm-table-sub">
                      Manage customer profiles, KYC verification status, and active ride assignments.
                    </p>
                  </div>

                  <div className="mr-adm-table-controls">
                    <div className="mr-adm-search-wrap">
                      <span className="mr-adm-search-ico" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="11" cy="11" r="8" />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setCurrentPage(1);
                        }}
                        placeholder="Search name, phone, DL, booking, bike..."
                        className="mr-adm-search-input"
                        aria-label="Search customers and active rides"
                      />
                    </div>

                    <select
                      aria-label="Filter by KYC status"
                      value={kycFilter}
                      onChange={(e) => {
                        setKycFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="mr-adm-filter-select"
                    >
                      <option value="all">All KYC Status</option>
                      <option value="verified">Verified</option>
                      <option value="pending">Pending</option>
                      <option value="rejected">Rejected</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => exportCustomerRecordsCsv(customerRows)}
                      className="mr-adm-export-btn"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Export CSV
                    </button>
                  </div>
                </div>

                <div className="mr-adm-table-wrap mr-adm-table-wrap--kyc">
                  <table className="mr-adm-table mr-adm-table--kyc">
                    <thead>
                      <tr>
                        <th>CUSTOMER</th>
                        <th>EMAIL</th>
                        <th>DRIVING LICENSE</th>
                        <th style={{ textAlign: "center" }}>KYC STATUS</th>
                        <th>VEHICLE &amp; BOOKING</th>
                        <th style={{ textAlign: "center" }}>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedCustomerRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="mr-adm-empty-row">
                            No customer records match your active search or KYC filter.
                          </td>
                        </tr>
                      ) : (
                        paginatedCustomerRows.map((row) => {
                          const kycMeta = getKycMeta(row.kycStatusKey);
                          const dlMeta = getLicenseExpiryMeta(row.licenseExpiry);
                          const tone = getAvatarTone(row.customerName);

                          return (
                            <tr key={row.userId}>
                              <td>
                                <div className="mr-adm-cust-cell">
                                  <span
                                    className="mr-adm-cust-avatar"
                                    style={{
                                      backgroundColor: tone.bg,
                                      color: tone.color,
                                      border: `1px solid ${tone.border}`,
                                    }}
                                    aria-hidden="true"
                                  >
                                    {getInitials(row.customerName)}
                                  </span>
                                  <div>
                                    <div className="mr-adm-cust-name">{row.customerName}</div>
                                    <div className="mr-adm-cust-phone">{row.phone}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="mr-adm-email-cell">{row.email}</td>
                              <td>
                                <div className="mr-adm-dl-no">{row.drivingLicenceNo}</div>
                                <div className="mr-adm-dl-expiry-row">
                                  <span>Exp: {dlMeta.formatted}</span>
                                  {dlMeta.badgeText && (
                                    <span
                                      className={`mr-adm-exp-warn ${
                                        dlMeta.status === "expired" ? "is-expired" : "is-expiring"
                                      }`}
                                    >
                                      ⚠ {dlMeta.badgeText}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td style={{ textAlign: "center" }}>
                                <span className={`mr-adm-pill mra-kyc-pill ${kycMeta.pillClass}`}>
                                  {kycMeta.label}
                                </span>
                              </td>
                              <td>
                                <span className="mr-adm-vehicle-tag">{row.assignedVehicle}</span>
                                <div className="mra-booking-mono-id" title={row.bookingId}>
                                  {row.bookingId}
                                </div>
                                <div className="mr-adm-booking-slot" style={{ whiteSpace: "nowrap" }}>
                                  {row.rideSlot}
                                </div>
                              </td>
                              <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                                <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                                  <button
                                    type="button"
                                    className="mr-adm-icon-btn mr-adm-icon-btn--view"
                                    data-tooltip="View Details"
                                    title="View Details"
                                    aria-label={`View Details for ${row.customerName}`}
                                    onClick={() => setSelectedRow(row)}
                                  >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                      <circle cx="12" cy="12" r="3" />
                                    </svg>
                                  </button>

                                  <button
                                    type="button"
                                    className="mr-adm-icon-btn mr-adm-icon-btn--retire"
                                    data-tooltip="Review KYC"
                                    title="Review KYC"
                                    aria-label={`Review KYC for ${row.customerName}`}
                                    onClick={() => handleSelectTab("users", { selectedUserId: row.userId })}
                                  >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                      <path d="m9 12 2 2 4-4" />
                                    </svg>
                                  </button>

                                  <button
                                    type="button"
                                    className="mr-adm-icon-btn mr-adm-icon-btn--history"
                                    data-tooltip="Ride History"
                                    title="Ride History"
                                    aria-label={`Ride History for ${row.customerName}`}
                                    onClick={() => handleSelectTab("bookings")}
                                  >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                      <circle cx="12" cy="12" r="10" />
                                      <polyline points="12 6 12 12 16 14" />
                                    </svg>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {customerRows.length > 0 && (
                  <div className="mra-pricing-pagination">
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                      <span className="mra-muted" style={{ fontSize: "0.78rem" }}>
                        Showing {startIndex}–{endIndex} of {customerRows.length} customers
                      </span>
                      <select
                        className="mr-adm-filter-select"
                        style={{ height: "32px", padding: "0 0.55rem", fontSize: "0.76rem" }}
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        aria-label="Rows per page"
                        title="Rows per page"
                      >
                        {PAGE_SIZES.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="mra-actions">
                      <button
                        type="button"
                        className="mr-adm-btn-secondary"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </button>
                      <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#334155" }}>
                        Page {safePage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        className="mr-adm-btn-secondary"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {effectiveTab === "users" && <AdminUsersKycTab />}
          {effectiveTab === "vehicles" && <AdminVehiclesTab />}
          {effectiveTab === "pricing" && <AdminPricingTab />}
          {effectiveTab === "fleet" && <AdminFleetOperationsTab />}
          {effectiveTab === "bookings" && <AdminBookingManagementTab />}
          {effectiveTab === "payments" && <AdminPaymentManagementTab />}
          {effectiveTab === "coupons" && <AdminCouponManagementTab />}
          {effectiveTab === "reports" && <AdminReportsTab dateWindow={dateWindow} />}
          {effectiveTab === "support" && <AdminSupportTab />}
          {effectiveTab === "audit-logs" && <AdminAuditLogsTab />}
          {effectiveTab === "settings" && <AdminSettingsTab />}
        </div>

        {/* Customer & Ride Quick Inspection Modal */}
        {selectedRow && (
          <div
            className="mr-adm-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Customer and ride details"
            onClick={() => setSelectedRow(null)}
          >
            <div className="mr-adm-modal" onClick={(e) => e.stopPropagation()}>
              <div className="mr-adm-modal-head">
                <div className="mr-adm-cust-cell">
                  <span
                    className="mr-adm-cust-avatar"
                    style={{
                      backgroundColor: getAvatarTone(selectedRow.customerName).bg,
                      color: getAvatarTone(selectedRow.customerName).color,
                      border: `1px solid ${getAvatarTone(selectedRow.customerName).border}`,
                    }}
                    aria-hidden="true"
                  >
                    {getInitials(selectedRow.customerName)}
                  </span>
                  <div>
                    <h3>{selectedRow.customerName}</h3>
                    <div className="mr-adm-cust-phone">{selectedRow.userId}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRow(null)}
                  className="mr-adm-modal-close"
                  aria-label="Close modal"
                >
                  ×
                </button>
              </div>

              <div className="mr-adm-modal-grid">
                <div className="mr-adm-modal-field">
                  <span>Email</span>
                  <strong>{selectedRow.email}</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Phone</span>
                  <strong>{selectedRow.phone}</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Driving License No.</span>
                  <strong>{selectedRow.drivingLicenceNo}</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>License Expiry</span>
                  <strong>
                    {getLicenseExpiryMeta(selectedRow.licenseExpiry).formatted}{" "}
                    {getLicenseExpiryMeta(selectedRow.licenseExpiry).badgeText
                      ? `(${getLicenseExpiryMeta(selectedRow.licenseExpiry).badgeText})`
                      : ""}
                  </strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>KYC Status</span>
                  <strong>{getKycMeta(selectedRow.kycStatusKey).label}</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Assigned Vehicle</span>
                  <strong>{selectedRow.assignedVehicle}</strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Booking ID &amp; Slot</span>
                  <strong>
                    {selectedRow.bookingId} • {selectedRow.rideSlot}
                  </strong>
                </div>
                <div className="mr-adm-modal-field">
                  <span>Pickup Hub</span>
                  <strong>{selectedRow.hubName}</strong>
                </div>
              </div>

              <div className="mr-adm-modal-foot">
                <button
                  type="button"
                  onClick={() => {
                    const userId = selectedRow.userId;
                    setSelectedRow(null);
                    handleSelectTab("users", { selectedUserId: userId });
                  }}
                  className="mr-adm-btn-secondary"
                >
                  Review KYC
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRow(null);
                    handleSelectTab("bookings");
                  }}
                  className="mr-adm-btn-primary"
                >
                  View Ride History
                </button>
              </div>
            </div>
          </div>
        )}

        {passwordModalOpen && (
          <div
            className="mr-adm-modal-backdrop"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPasswordModalOpen(false);
            }}
          >
            <div className="mr-adm-modal" role="dialog" aria-modal="true" aria-label="Change Admin Password">
              <div className="mr-adm-modal-head">
                <div>
                  <h3 className="mr-adm-modal-title">Change Password</h3>
                  <p className="mr-adm-modal-sub">Update your MotoRide Admin account credentials</p>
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

              <form onSubmit={handlePasswordChange} className="mra-stack" style={{ marginTop: "0.75rem" }}>
                {passwordFeedback.text && (
                  <div
                    className={passwordFeedback.type === "error" ? "mra-error" : "mra-success"}
                    role={passwordFeedback.type === "error" ? "alert" : "status"}
                  >
                    {passwordFeedback.text}
                  </div>
                )}

                <label className="mra-field">
                  <span>Current Password</span>
                  <input
                    type="password"
                    required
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
                    minLength={6}
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                    }
                    placeholder="At least 6 characters"
                  />
                </label>

                <label className="mra-field">
                  <span>Confirm New Password</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                    }
                    placeholder="Re-enter new password"
                  />
                </label>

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
                    className="mr-adm-btn-primary"
                    disabled={passwordSaving}
                  >
                    {passwordSaving ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <InvoiceModal />

        <footer className="mr-adm-footer">
          {branding.footerText || "© 2026 Powered by Vibrantick Infotech Solutions | All rights reserved."}
        </footer>
      </main>
    </div>
  );
}
