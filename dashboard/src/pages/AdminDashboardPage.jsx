/**
 * AdminDashboardPage.jsx — Executive Role-Based Admin & Operations Dashboard
 * Isolated under /admin/* without public site navbar/footer:
 * - Dark emerald sidebar (#0A1914) with MAIN / OPERATIONS / GROWTH sections & View Public Site link
 * - Top executive header bar (#F8FAFC) with live status pill, date selector, + Add Bike & View All Rides
 * - Overview KPIs, Operational Attention Queue, vertical Audit Trail, & upgraded Customers & Active Rides table
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useBooking } from "../context/BookingContext";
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

const ALL_TABS = [
  {
    id: "overview",
    section: "MAIN",
    label: "Dashboard",
    headerTitle: "Operations Dashboard",
    headerSub: "Real-time fleet, KYC, and booking overview",
    roles: ["admin", "fleet", "support"],
  },
  {
    id: "users",
    section: "ADMIN PANEL",
    label: "User Management",
    headerTitle: "Users & KYC Verification",
    headerSub: "Approve driving licences, inspect documents, and manage rider profiles",
    roles: ["admin", "support"],
  },
  {
    id: "vehicles",
    section: "ADMIN PANEL",
    label: "Vehicle Management",
    headerTitle: "Vehicle Management",
    headerSub: "Manage vehicle details, registration documents, insurance, and photos",
    roles: ["admin", "fleet"],
  },
  {
    id: "pricing",
    section: "ADMIN PANEL",
    label: "Pricing Management",
    headerTitle: "Pricing Management",
    headerSub: "Configure hourly and daily rates, late fees, and security deposits",
    roles: ["admin"],
  },
  {
    id: "bookings",
    section: "ADMIN PANEL",
    label: "Booking Management",
    headerTitle: "Booking Management",
    headerSub: "Booking operations and ride lifecycle tools",
    roles: ["admin", "support"],
  },
  {
    id: "fleet",
    section: "ADMIN PANEL",
    label: "Fleet Management",
    headerTitle: "Fleet Management",
    headerSub: "Manage availability, handover and return inspections, and maintenance",
    roles: ["admin", "fleet"],
  },
  {
    id: "payments",
    section: "ADMIN PANEL",
    label: "Payment Management",
    headerTitle: "Payment Management",
    headerSub: "Track rental payments, refunds, invoices, and deposit settlements",
    roles: ["admin"],
  },
  {
    id: "coupons",
    section: "ADMIN PANEL",
    label: "Coupon Management",
    headerTitle: "Coupon Management",
    headerSub: "Create offers, manage validity and usage, and control activation",
    roles: ["admin"],
  },
  {
    id: "reports",
    section: "ADMIN PANEL",
    label: "Reports",
    headerTitle: "Reports",
    headerSub: "Explore revenue, fleet utilisation, and customer analytics",
    roles: ["admin"],
  },
  {
    id: "support",
    section: "ADMIN PANEL",
    label: "Support",
    headerTitle: "Support",
    headerSub: "Manage customer complaints, payment disputes, and support replies",
    roles: ["admin", "support"],
  },
  {
    id: "audit-logs",
    section: "ADMIN PANEL",
    label: "Audit Logs",
    headerTitle: "Audit Logs",
    headerSub: "Read-only session activity trail and loaded booking change history",
    roles: ["admin"],
  },
  {
    id: "settings",
    section: "ADMIN PANEL",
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

export default function AdminDashboardPage() {
  const { staffUser, logoutStaff, users, reviewUserKyc } = useAuth();
  const bookingCtx = useBooking();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = getTabFromPath(location.pathname);
  const [dateWindow, setDateWindow] = useState("today");
  const [searchQuery, setSearchQuery] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [selectedRow, setSelectedRow] = useState(null);
  const [openMenuRowId, setOpenMenuRowId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const closeMenu = () => setOpenMenuRowId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const activeRole = staffUser?.role || "admin";
  const isAdmin = activeRole === "admin";
  const visibleTabs = ALL_TABS.filter((tab) => isAdmin || tab.roles.includes(activeRole));
  const effectiveTab = visibleTabs.some((t) => t.id === activeTab)
    ? activeTab
    : visibleTabs[0]?.id || "overview";

  const currentTabObj = visibleTabs.find((t) => t.id === effectiveTab) || visibleTabs[0];
  const groupedSections = [...new Set(visibleTabs.map((t) => t.section))];

  const customerRows = useMemo(() => {
    const records = buildAdminCustomerRecords(users, bookingCtx?.rides);
    return filterCustomerRecords(records, searchQuery, kycFilter);
  }, [users, bookingCtx?.rides, searchQuery, kycFilter]);

  const handleSelectTab = (tabId, navState = null) => {
    setSidebarOpen(false);
    if (tabId === "overview") {
      navigate("/", navState ? { state: navState } : undefined);
    } else {
      navigate(`/${tabId}`, navState ? { state: navState } : undefined);
    }
  };

  const handleQuickApproveKyc = (row) => {
    const note = `Quick-approved from Operations Dashboard by ${activeRole.toUpperCase()}.`;
    reviewUserKyc?.(row.userId, "verified", note);
    bookingCtx?.addAuditLog?.(activeRole, "KYC_VERIFIED", row.userId, `${row.customerName}: ${note}`);
    setOpenMenuRowId(null);
    if (selectedRow?.userId === row.userId) {
      setSelectedRow((prev) => (prev ? { ...prev, kycStatusKey: "verified", kycStatus: "verified" } : null));
    }
  };

  const handleLogout = () => {
    logoutStaff();
    navigate("/login");
  };

  const staffName = staffUser?.name || "Admin Lead";
  const staffInitials = getInitials(staffName);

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
      <aside className={`mr-adm-sidebar${sidebarOpen ? " is-open" : ""}`}>
        <div className="mr-adm-sb-top">
          <div className="mr-adm-brand" style={{ justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
              <span className="mr-adm-brand-ico" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="5.5" cy="17.5" r="3.25" />
                  <circle cx="18.5" cy="17.5" r="3.25" />
                  <path d="M9 17.5h6l-1.8-6.5H9.5" />
                  <path d="M13.5 11h3.5l1.5 6.5" />
                </svg>
              </span>
              <div>
                <div className="mr-adm-brand-title">MotoRide Admin</div>
                <div className="mr-adm-brand-sub">Operations Panel</div>
              </div>
            </div>
            <button
              type="button"
              className="mr-adm-sb-close"
              aria-label="Close navigation drawer"
              onClick={() => setSidebarOpen(false)}
            >
              ×
            </button>
          </div>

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
                    >
                      {renderNavIcon(tab.id)}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>

        <div className="mr-adm-sb-bottom">
          <div className="mr-adm-profile">
            <span className="mr-adm-avatar" aria-hidden="true">
              {staffInitials}
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="mr-adm-profile-name">
                {staffName} • {activeRole.toUpperCase()}
              </div>
              <div className="mr-adm-profile-role">
                {staffUser?.email || "admin@motoride.in"}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Logout"
            onClick={handleLogout}
            className="mr-adm-logout-btn"
          >
            Logout
          </button>

          <a
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mr-adm-public-link"
          >
            ← View Public Site
          </a>
        </div>
      </aside>

      {/* Main Executive Workspace */}
      <main className="mr-adm-main">
        {/* Clean Light Top Header Bar (#F8FAFC) */}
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
                {currentTabObj?.headerTitle || "Operations Dashboard"}
              </h1>
              <span className="mr-adm-live-pill">
                <span className="mr-adm-live-dot" aria-hidden="true" />
                All Hubs Live • Active
              </span>
            </div>
            <p className="mr-adm-page-sub">
              {currentTabObj?.headerSub || "Real-time fleet, KYC, and booking overview"}
            </p>
          </div>

          <div className="mr-adm-topbar-actions">
            {(effectiveTab === "overview" || effectiveTab === "reports") && (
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
                  <option value="today">Today (09 Dec)</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                </select>
              </div>
            )}

            {effectiveTab === "overview" && (isAdmin || activeRole === "fleet") && (
              <button
                type="button"
                onClick={() => handleSelectTab("vehicles")}
                className="mr-adm-btn-primary"
              >
                + Add Bike
              </button>
            )}

            {effectiveTab === "overview" && (isAdmin || activeRole === "support") && (
              <button
                type="button"
                onClick={() => handleSelectTab("bookings")}
                className="mr-adm-btn-secondary"
              >
                View All Rides
              </button>
            )}
          </div>
        </header>

        <div className="mr-adm-body">
          {effectiveTab === "overview" && (
            <>
              <AdminOverviewTab onNavigateTab={(tabId) => handleSelectTab(tabId)} />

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
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search name, phone, DL, booking, bike..."
                        className="mr-adm-search-input"
                      />
                    </div>

                    <select
                      aria-label="Filter by KYC status"
                      value={kycFilter}
                      onChange={(e) => setKycFilter(e.target.value)}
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

                <div className="mr-adm-table-wrap">
                  <table className="mr-adm-table">
                    <thead>
                      <tr>
                        <th>CUSTOMER</th>
                        <th>EMAIL</th>
                        <th>DRIVING LICENSE</th>
                        <th>KYC STATUS</th>
                        <th>VEHICLE &amp; BOOKING</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customerRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="mr-adm-empty-row">
                            No customer records match your active search or KYC filter.
                          </td>
                        </tr>
                      ) : (
                        customerRows.map((row) => {
                          const kycMeta = getKycMeta(row.kycStatusKey);
                          const dlMeta = getLicenseExpiryMeta(row.licenseExpiry);
                          const tone = getAvatarTone(row.customerName);
                          const isMenuOpen = openMenuRowId === row.userId;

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
                              <td>{row.email}</td>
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
                              <td>
                                <span className={`mr-adm-pill ${kycMeta.pillClass}`}>
                                  {kycMeta.label}
                                </span>
                              </td>
                              <td>
                                <span className="mr-adm-vehicle-tag">{row.assignedVehicle}</span>
                                <div className="mr-adm-booking-id">
                                  {row.bookingId}{" "}
                                  <span className="mr-adm-booking-slot">• {row.rideSlot}</span>
                                </div>
                              </td>
                              <td style={{ textAlign: "right" }}>
                                <div className="mr-adm-actions-cell">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedRow(row)}
                                    className="mr-adm-view-btn"
                                  >
                                    View Details
                                  </button>

                                  <div
                                    className="mr-adm-menu-wrap"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      aria-label={`More actions for ${row.customerName}`}
                                      aria-expanded={isMenuOpen}
                                      onClick={() =>
                                        setOpenMenuRowId((prev) =>
                                          prev === row.userId ? null : row.userId
                                        )
                                      }
                                      className="mr-adm-menu-btn"
                                    >
                                      ⋯
                                    </button>

                                    {isMenuOpen && (
                                      <div className="mr-adm-row-menu" role="menu">
                                        <button
                                          type="button"
                                          role="menuitem"
                                          disabled={row.kycStatusKey === "verified"}
                                          onClick={() => handleQuickApproveKyc(row)}
                                        >
                                          {row.kycStatusKey === "verified"
                                            ? "✓ KYC Verified"
                                            : "Approve KYC"}
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          onClick={() => {
                                            setOpenMenuRowId(null);
                                            handleSelectTab("users", { selectedUserId: row.userId });
                                          }}
                                        >
                                          Review KYC
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          onClick={() => {
                                            setOpenMenuRowId(null);
                                            handleSelectTab("bookings");
                                          }}
                                        >
                                          View Ride History
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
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
          {effectiveTab === "reports" && <AdminReportsTab />}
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

        <InvoiceModal />
      </main>
    </div>
  );
}
