import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { HUB_LOCATIONS, useBooking } from "../../context/BookingContext";
import { API_ROOT } from "../../utils/apiBase";
import { handleVehicleImageError } from "../../utils/imageFallback";

const CATEGORIES = ["Scooter", "Commuter", "Sports", "Cruiser", "Touring", "Electric"];
const FUEL_TYPES = ["Petrol", "Electric"];
const TRANSMISSIONS = ["Automatic", "Manual"];
const VEHICLE_STATUSES = ["available", "booked", "in_transit", "maintenance", "retired"];
const BOOKING_STATUSES = [
  { value: "pending_payment", label: "Pending Payment" },
  { value: "confirmed", label: "Confirmed" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const EMPTY_VEHICLE_FORM = {
  name: "",
  brand: "",
  registrationNumber: "",
  category: "Scooter",
  fuelType: "Petrol",
  transmission: "Automatic",
  hub: HUB_LOCATIONS[0]?.name || "Sector 17 Plaza Hub",
  slot3h: "149",
  hourly: "59",
  daily: "549",
  securityDeposit: "1000",
  lateFeePerHour: "75",
  imageUrl: "",
  status: "available",
};

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusPill({ text, tone = "neutral" }) {
  const palette = {
    green: { bg: "#dcfce7", color: "#15803d" },
    blue: { bg: "#dbeafe", color: "#1d4ed8" },
    amber: { bg: "#fef3c7", color: "#b45309" },
    red: { bg: "#fee2e2", color: "#b91c1c" },
    neutral: { bg: "#f1f5f9", color: "#334155" },
  }[tone] || { bg: "#f1f5f9", color: "#334155" };

  return (
    <span
      style={{
        display: "inline-block",
        padding: "4px 10px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 700,
        background: palette.bg,
        color: palette.color,
        textTransform: "capitalize",
        whiteSpace: "nowrap",
      }}
    >
      {String(text || "unknown").replace(/_/g, " ")}
    </span>
  );
}

function getStatusTone(status) {
  const s = String(status || "").toLowerCase();
  if (["available", "confirmed", "completed", "verified", "paid"].includes(s)) return "green";
  if (["active", "in_transit"].includes(s)) return "blue";
  if (["pending", "pending_payment", "maintenance", "booked"].includes(s)) return "amber";
  if (["cancelled", "rejected", "retired", "failed", "refunded"].includes(s)) return "red";
  return "neutral";
}

export default function AdminDashboardPage() {
  const { adminToken, adminUser, logoutAdmin } = useAuth();
  const { refreshVehicles } = useBooking();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("overview");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [vehicles, setVehicles] = useState([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [vehicleStatusFilter, setVehicleStatusFilter] = useState("All");
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState(null);
  const [vehicleForm, setVehicleForm] = useState(EMPTY_VEHICLE_FORM);
  const [vehicleSaving, setVehicleSaving] = useState(false);

  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("All");
  const [updatingBookingId, setUpdatingBookingId] = useState("");

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [kycFilter, setKycFilter] = useState("All");
  const [updatingUserId, setUpdatingUserId] = useState("");

  const showNotice = useCallback((type, message) => {
    setFeedback({ type, message });
  }, []);

  const adminFetch = useCallback(
    async (path, options = {}) => {
      const response = await fetch(`${API_ROOT}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
          ...(options.headers || {}),
        },
      });

      const data = await response.json().catch(() => null);
      if (response.status === 401 || response.status === 403) {
        logoutAdmin();
        navigate("/admin/login", { replace: true });
        throw new Error(data?.message || "Admin session expired. Please sign in again.");
      }
      if (!response.ok) {
        throw new Error(data?.message || `Request failed (HTTP ${response.status})`);
      }
      return data;
    },
    [adminToken, logoutAdmin, navigate]
  );

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await adminFetch("/admin/stats");
      setStats(data.stats || null);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setStatsLoading(false);
    }
  }, [adminFetch, showNotice]);

  const loadVehicles = useCallback(async () => {
    setVehiclesLoading(true);
    try {
      const data = await adminFetch("/vehicles/all");
      setVehicles(Array.isArray(data.vehicles) ? data.vehicles : []);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setVehiclesLoading(false);
    }
  }, [adminFetch, showNotice]);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    try {
      const params = new URLSearchParams();
      if (bookingStatusFilter !== "All") params.set("status", bookingStatusFilter);
      if (bookingSearch.trim()) params.set("search", bookingSearch.trim());
      const query = params.toString() ? `?${params.toString()}` : "";
      const data = await adminFetch(`/admin/bookings${query}`);
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setBookingsLoading(false);
    }
  }, [adminFetch, bookingSearch, bookingStatusFilter, showNotice]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const params = new URLSearchParams();
      if (kycFilter !== "All") params.set("kycStatus", kycFilter);
      if (userSearch.trim()) params.set("search", userSearch.trim());
      const query = params.toString() ? `?${params.toString()}` : "";
      const data = await adminFetch(`/admin/users${query}`);
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUsersLoading(false);
    }
  }, [adminFetch, kycFilter, showNotice, userSearch]);

  useEffect(() => {
    if (activeTab === "overview") loadStats();
    if (activeTab === "vehicles") loadVehicles();
    if (activeTab === "bookings") loadBookings();
    if (activeTab === "users") loadUsers();
  }, [activeTab, loadBookings, loadStats, loadUsers, loadVehicles]);

  const filteredVehicles = useMemo(() => {
    const q = vehicleSearch.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (vehicleStatusFilter !== "All" && v.status !== vehicleStatusFilter) return false;
      if (!q) return true;
      return (
        v.name?.toLowerCase().includes(q) ||
        v.brand?.toLowerCase().includes(q) ||
        v.registrationNumber?.toLowerCase().includes(q) ||
        v.hub?.toLowerCase().includes(q)
      );
    });
  }, [vehicles, vehicleSearch, vehicleStatusFilter]);

  const openAddVehicleModal = () => {
    setEditingVehicleId(null);
    setVehicleForm(EMPTY_VEHICLE_FORM);
    setVehicleModalOpen(true);
  };

  const openEditVehicleModal = (vehicle) => {
    setEditingVehicleId(vehicle._id);
    setVehicleForm({
      name: vehicle.name || "",
      brand: vehicle.brand || "",
      registrationNumber: vehicle.registrationNumber || "",
      category: vehicle.category || "Scooter",
      fuelType: vehicle.fuelType || "Petrol",
      transmission: vehicle.transmission || "Automatic",
      hub: vehicle.hub || HUB_LOCATIONS[0]?.name || "",
      slot3h: String(vehicle.pricing?.slot3h ?? 0),
      hourly: String(vehicle.pricing?.hourly ?? ""),
      daily: String(vehicle.pricing?.daily ?? ""),
      securityDeposit: String(vehicle.pricing?.securityDeposit ?? 1000),
      lateFeePerHour: String(vehicle.pricing?.lateFeePerHour ?? 50),
      imageUrl: (Array.isArray(vehicle.images) && vehicle.images[0]) || "",
      status: vehicle.status || "available",
    });
    setVehicleModalOpen(true);
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    setVehicleSaving(true);
    try {
      const payload = {
        name: vehicleForm.name.trim(),
        brand: vehicleForm.brand.trim(),
        registrationNumber: vehicleForm.registrationNumber.trim().toUpperCase(),
        category: vehicleForm.category,
        fuelType: vehicleForm.fuelType,
        transmission: vehicleForm.transmission,
        hub: vehicleForm.hub.trim(),
        pricing: {
          slot3h: Number(vehicleForm.slot3h || 0),
          hourly: Number(vehicleForm.hourly),
          daily: Number(vehicleForm.daily),
          securityDeposit: Number(vehicleForm.securityDeposit || 0),
          lateFeePerHour: Number(vehicleForm.lateFeePerHour || 0),
        },
        images: vehicleForm.imageUrl.trim() ? [vehicleForm.imageUrl.trim()] : [],
        status: vehicleForm.status,
      };

      if (!payload.name || !payload.brand || !payload.registrationNumber || !payload.hub) {
        throw new Error("Name, brand, registration number, and hub are required.");
      }
      if (!Number.isFinite(payload.pricing.hourly) || payload.pricing.hourly <= 0) {
        throw new Error("Hourly rate must be greater than 0.");
      }
      if (!Number.isFinite(payload.pricing.daily) || payload.pricing.daily <= 0) {
        throw new Error("Daily rate must be greater than 0.");
      }

      if (editingVehicleId) {
        await adminFetch(`/vehicles/${editingVehicleId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        showNotice("success", `Updated ${payload.name} (${payload.registrationNumber}).`);
      } else {
        await adminFetch("/vehicles", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showNotice("success", `Added ${payload.name} (${payload.registrationNumber}) to fleet.`);
      }

      setVehicleModalOpen(false);
      await Promise.all([loadVehicles(), refreshVehicles?.(), loadStats()]);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setVehicleSaving(false);
    }
  };

  const handleRetireVehicle = async (vehicle) => {
    if (!window.confirm(`Retire ${vehicle.name} (${vehicle.registrationNumber}) from customer catalog?`)) {
      return;
    }
    try {
      await adminFetch(`/vehicles/${vehicle._id}/retire`, { method: "PATCH" });
      showNotice("success", `${vehicle.name} marked as retired.`);
      await Promise.all([loadVehicles(), refreshVehicles?.(), loadStats()]);
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleDeleteVehicle = async (vehicle) => {
    if (!window.confirm(`Permanently delete ${vehicle.name} (${vehicle.registrationNumber})?`)) {
      return;
    }
    try {
      await adminFetch(`/vehicles/${vehicle._id}`, { method: "DELETE" });
      showNotice("success", `${vehicle.name} deleted.`);
      await Promise.all([loadVehicles(), refreshVehicles?.(), loadStats()]);
    } catch (err) {
      showNotice("error", err.message);
    }
  };

  const handleBookingStatusChange = async (bookingId, nextStatus) => {
    setUpdatingBookingId(bookingId);
    try {
      const data = await adminFetch(`/admin/bookings/${bookingId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setBookings((prev) =>
        prev.map((item) => (item._id === bookingId ? data.booking : item))
      );
      showNotice("success", `Booking updated to ${nextStatus.replace(/_/g, " ")}.`);
      loadStats();
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUpdatingBookingId("");
    }
  };

  const handleKycUpdate = async (userId, kycStatus) => {
    let rejectionReason = "";
    if (kycStatus === "rejected") {
      rejectionReason = window.prompt("Reason for rejecting KYC:", "Documents unclear") || "Documents unclear";
    }
    setUpdatingUserId(userId);
    try {
      const data = await adminFetch(`/admin/users/${userId}/kyc`, {
        method: "PATCH",
        body: JSON.stringify({ kycStatus, rejectionReason }),
      });
      setUsers((prev) => prev.map((u) => (u._id === userId ? data.user : u)));
      showNotice("success", `Customer KYC marked as ${kycStatus}.`);
      loadStats();
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUpdatingUserId("");
    }
  };

  const handleBlockToggle = async (targetUser) => {
    setUpdatingUserId(targetUser._id);
    try {
      const data = await adminFetch(`/admin/users/${targetUser._id}/block`, {
        method: "PATCH",
        body: JSON.stringify({ isBlocked: !targetUser.isBlocked }),
      });
      setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? data.user : u)));
      showNotice("success", data.message || "User status updated.");
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUpdatingUserId("");
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", color: "#0f172a" }}>
      {/* Top Admin Header */}
      <header
        style={{
          background: "#ffffff",
          borderBottom: "1px solid #e2e8f0",
          position: "sticky",
          top: 0,
          zIndex: 20,
        }}
      >
        <div
          style={{
            maxWidth: "1360px",
            margin: "0 auto",
            padding: "14px 24px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontSize: "20px", fontWeight: 800 }}>
              Moto<span style={{ color: "#16A34A" }}>Ride</span>
            </span>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                background: "#dcfce7",
                color: "#15803d",
                padding: "4px 10px",
                borderRadius: "999px",
              }}
            >
              Admin Panel
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "13px", color: "#475569", fontWeight: 600 }}>
              {adminUser?.name || "Admin"} ({adminUser?.email})
            </span>
            <Link
              to="/vehicles"
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "#0f172a",
                textDecoration: "none",
                padding: "7px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
              }}
            >
              Customer Site ↗
            </Link>
            <button
              type="button"
              onClick={() => {
                logoutAdmin();
                navigate("/admin/login", { replace: true });
              }}
              style={{
                fontSize: "13px",
                fontWeight: 700,
                color: "#ffffff",
                background: "#0f172a",
                border: "none",
                borderRadius: "8px",
                padding: "8px 14px",
                cursor: "pointer",
              }}
            >
              Logout
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          style={{
            maxWidth: "1360px",
            margin: "0 auto",
            padding: "0 24px",
            display: "flex",
            gap: "8px",
            overflowX: "auto",
          }}
        >
          {[
            { key: "overview", label: "Overview" },
            { key: "vehicles", label: "Vehicles (Fleet)" },
            { key: "bookings", label: "Bookings" },
            { key: "users", label: "Users & KYC" },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                style={{
                  padding: "11px 16px",
                  border: "none",
                  borderBottom: active ? "3px solid #16A34A" : "3px solid transparent",
                  background: "transparent",
                  color: active ? "#15803d" : "#475569",
                  fontWeight: active ? 700 : 600,
                  fontSize: "14px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main style={{ maxWidth: "1360px", margin: "0 auto", padding: "24px" }}>
        {feedback.message && (
          <div
            role="status"
            style={{
              marginBottom: "18px",
              padding: "12px 16px",
              borderRadius: "10px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              fontSize: "14px",
              fontWeight: 600,
              background: feedback.type === "error" ? "#fef2f2" : "#ecfdf5",
              color: feedback.type === "error" ? "#b91c1c" : "#15803d",
              border: `1px solid ${feedback.type === "error" ? "#fecaca" : "#bbf7d0"}`,
            }}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback({ type: "", message: "" })}
              style={{
                border: "none",
                background: "transparent",
                color: "inherit",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <section>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
              <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 800 }}>Operations Overview</h2>
              <button
                type="button"
                onClick={loadStats}
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {statsLoading ? "Refreshing..." : "Refresh Stats"}
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "16px",
              }}
            >
              {[
                { label: "Active Fleet Vehicles", value: stats?.totalVehicles ?? "—", sub: `${stats?.availableVehicles ?? 0} available now` },
                { label: "Total Bookings", value: stats?.totalBookings ?? "—", sub: `${stats?.confirmedBookings ?? 0} confirmed · ${stats?.activeBookings ?? 0} active` },
                { label: "Paid Rental Revenue", value: stats ? `₹${Number(stats.totalRevenue || 0).toLocaleString("en-IN")}` : "—", sub: "Verified Razorpay payments" },
                { label: "Registered Customers", value: stats?.totalCustomers ?? "—", sub: `${stats?.pendingKycUsers ?? 0} pending KYC` },
              ].map((card) => (
                <div
                  key={card.label}
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "14px",
                    padding: "20px",
                  }}
                >
                  <div style={{ fontSize: "13px", fontWeight: 600, color: "#64748b" }}>{card.label}</div>
                  <div style={{ fontSize: "28px", fontWeight: 800, color: "#0f172a", margin: "8px 0 4px" }}>
                    {card.value}
                  </div>
                  <div style={{ fontSize: "12px", color: "#16A34A", fontWeight: 600 }}>{card.sub}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* VEHICLES TAB */}
        {activeTab === "vehicles" && (
          <section>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "18px",
              }}
            >
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", flex: 1 }}>
                <input
                  type="text"
                  value={vehicleSearch}
                  onChange={(e) => setVehicleSearch(e.target.value)}
                  placeholder="Search name, brand, reg no, hub..."
                  style={{
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    minWidth: "240px",
                    fontSize: "14px",
                  }}
                />
                <select
                  value={vehicleStatusFilter}
                  onChange={(e) => setVehicleStatusFilter(e.target.value)}
                  style={{
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    background: "#ffffff",
                  }}
                >
                  <option value="All">All Statuses</option>
                  {VEHICLE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openAddVehicleModal}
                style={{
                  padding: "10px 16px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#16A34A",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                + Add Vehicle
              </button>
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "14px",
                overflowX: "auto",
              }}
            >
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                    <th style={{ padding: "12px 14px" }}>Vehicle</th>
                    <th style={{ padding: "12px 14px" }}>Reg. No.</th>
                    <th style={{ padding: "12px 14px" }}>Hub</th>
                    <th style={{ padding: "12px 14px" }}>Pricing (3h / Hr / Day)</th>
                    <th style={{ padding: "12px 14px" }}>Deposit</th>
                    <th style={{ padding: "12px 14px" }}>Status</th>
                    <th style={{ padding: "12px 14px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {vehiclesLoading ? (
                    <tr>
                      <td colSpan={7} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                        Loading fleet from MongoDB...
                      </td>
                    </tr>
                  ) : filteredVehicles.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                        No vehicles match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredVehicles.map((v) => (
                      <tr key={v._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <img
                              src={v.images?.[0] || ""}
                              alt={v.name}
                              onError={handleVehicleImageError}
                              style={{
                                width: "48px",
                                height: "36px",
                                objectFit: "cover",
                                borderRadius: "6px",
                                background: "#f1f5f9",
                              }}
                            />
                            <div>
                              <div style={{ fontWeight: 700 }}>{v.name}</div>
                              <div style={{ fontSize: "12px", color: "#64748b" }}>
                                {v.brand} · {v.category} · {v.fuelType}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "12px 14px", fontFamily: "monospace", fontWeight: 700 }}>
                          {v.registrationNumber}
                        </td>
                        <td style={{ padding: "12px 14px" }}>{v.hub}</td>
                        <td style={{ padding: "12px 14px" }}>
                          ₹{v.pricing?.slot3h || 0} / ₹{v.pricing?.hourly || 0} / ₹{v.pricing?.daily || 0}
                        </td>
                        <td style={{ padding: "12px 14px" }}>₹{v.pricing?.securityDeposit ?? 0}</td>
                        <td style={{ padding: "12px 14px" }}>
                          <StatusPill text={v.status} tone={getStatusTone(v.status)} />
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              onClick={() => openEditVehicleModal(v)}
                              style={{
                                padding: "6px 10px",
                                borderRadius: "6px",
                                border: "1px solid #cbd5e1",
                                background: "#ffffff",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Edit
                            </button>
                            {v.status !== "retired" && (
                              <button
                                type="button"
                                onClick={() => handleRetireVehicle(v)}
                                style={{
                                  padding: "6px 10px",
                                  borderRadius: "6px",
                                  border: "1px solid #fed7aa",
                                  background: "#fff7ed",
                                  color: "#c2410c",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Retire
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteVehicle(v)}
                              style={{
                                padding: "6px 10px",
                                borderRadius: "6px",
                                border: "1px solid #fecaca",
                                background: "#fef2f2",
                                color: "#b91c1c",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* BOOKINGS TAB */}
        {activeTab === "bookings" && (
          <section>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "18px",
              }}
            >
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", flex: 1 }}>
                <input
                  type="text"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search customer, vehicle, reg no, hub..."
                  style={{
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    minWidth: "240px",
                    fontSize: "14px",
                  }}
                />
                <select
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value)}
                  style={{
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    background: "#ffffff",
                  }}
                >
                  <option value="All">All Booking Statuses</option>
                  {BOOKING_STATUSES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={loadBookings}
                  style={{
                    padding: "9px 14px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Apply / Refresh
                </button>
              </div>
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "14px",
                overflowX: "auto",
              }}
            >
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                    <th style={{ padding: "12px 14px" }}>Customer</th>
                    <th style={{ padding: "12px 14px" }}>Vehicle & Hub</th>
                    <th style={{ padding: "12px 14px" }}>Schedule</th>
                    <th style={{ padding: "12px 14px" }}>Amount</th>
                    <th style={{ padding: "12px 14px" }}>Razorpay Payment</th>
                    <th style={{ padding: "12px 14px" }}>Booking Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookingsLoading ? (
                    <tr>
                      <td colSpan={6} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                        Loading bookings from MongoDB...
                      </td>
                    </tr>
                  ) : bookings.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                        No bookings found.
                      </td>
                    </tr>
                  ) : (
                    bookings.map((b) => (
                      <tr key={b._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ fontWeight: 700 }}>{b.user?.name || "Unknown User"}</div>
                          <div style={{ fontSize: "12px", color: "#64748b" }}>{b.user?.email}</div>
                          <div style={{ fontSize: "12px", color: "#64748b" }}>{b.user?.phone}</div>
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ fontWeight: 700 }}>{b.vehicle?.name || "Deleted Vehicle"}</div>
                          <div style={{ fontSize: "12px", color: "#64748b" }}>
                            {b.vehicle?.registrationNumber} · {b.hub}
                          </div>
                        </td>
                        <td style={{ padding: "12px 14px", fontSize: "12px" }}>
                          <div>
                            <strong>Pickup:</strong> {formatDateTime(b.pickupAt)}
                          </div>
                          <div>
                            <strong>Drop:</strong> {formatDateTime(b.dropAt)}
                          </div>
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ fontWeight: 700 }}>₹{b.totalAmount}</div>
                          <div style={{ fontSize: "12px", color: "#64748b" }}>
                            Rent ₹{b.rentalAmount} + Dep ₹{b.securityDepositAmount}
                          </div>
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <StatusPill
                            text={b.payment?.status || "pending"}
                            tone={getStatusTone(b.payment?.status || "pending")}
                          />
                          {b.payment?.razorpayPaymentId && (
                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px", fontFamily: "monospace" }}>
                              {b.payment.razorpayPaymentId}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <select
                            aria-label={`Booking status for ${b._id}`}
                            value={b.status}
                            disabled={updatingBookingId === b._id}
                            onChange={(e) => handleBookingStatusChange(b._id, e.target.value)}
                            style={{
                              padding: "7px 10px",
                              borderRadius: "8px",
                              border: "1px solid #cbd5e1",
                              fontSize: "13px",
                              fontWeight: 600,
                              background: "#ffffff",
                            }}
                          >
                            {BOOKING_STATUSES.map((st) => (
                              <option key={st.value} value={st.value}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* USERS & KYC TAB */}
        {activeTab === "users" && (
          <section>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                alignItems: "center",
                marginBottom: "18px",
              }}
            >
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, phone, DL..."
                style={{
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  minWidth: "240px",
                  fontSize: "14px",
                }}
              />
              <select
                value={kycFilter}
                onChange={(e) => setKycFilter(e.target.value)}
                style={{
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "14px",
                  background: "#ffffff",
                }}
              >
                <option value="All">All KYC Statuses</option>
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
              </select>
              <button
                type="button"
                onClick={loadUsers}
                style={{
                  padding: "9px 14px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Apply / Refresh
              </button>
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "14px",
                overflowX: "auto",
              }}
            >
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                    <th style={{ padding: "12px 14px" }}>Customer</th>
                    <th style={{ padding: "12px 14px" }}>Phone</th>
                    <th style={{ padding: "12px 14px" }}>Driving Licence</th>
                    <th style={{ padding: "12px 14px" }}>KYC Status</th>
                    <th style={{ padding: "12px 14px" }}>Account</th>
                    <th style={{ padding: "12px 14px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {usersLoading ? (
                    <tr>
                      <td colSpan={6} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                        Loading customers from MongoDB...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                        No customers found.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u._id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ fontWeight: 700 }}>{u.name}</div>
                          <div style={{ fontSize: "12px", color: "#64748b" }}>{u.email}</div>
                        </td>
                        <td style={{ padding: "12px 14px" }}>{u.phone}</td>
                        <td style={{ padding: "12px 14px", fontFamily: "monospace" }}>
                          {u.drivingLicenseNumber || "Not submitted"}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <StatusPill text={u.kycStatus} tone={getStatusTone(u.kycStatus)} />
                          {u.kycRejectionReason && u.kycStatus === "rejected" && (
                            <div style={{ fontSize: "11px", color: "#b91c1c", marginTop: "4px" }}>
                              {u.kycRejectionReason}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <StatusPill
                            text={u.isBlocked ? "blocked" : "active"}
                            tone={u.isBlocked ? "red" : "green"}
                          />
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            {u.kycStatus !== "verified" && (
                              <button
                                type="button"
                                disabled={updatingUserId === u._id}
                                onClick={() => handleKycUpdate(u._id, "verified")}
                                style={{
                                  padding: "6px 10px",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: "#16A34A",
                                  color: "#ffffff",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Verify KYC
                              </button>
                            )}
                            {u.kycStatus !== "rejected" && (
                              <button
                                type="button"
                                disabled={updatingUserId === u._id}
                                onClick={() => handleKycUpdate(u._id, "rejected")}
                                style={{
                                  padding: "6px 10px",
                                  borderRadius: "6px",
                                  border: "1px solid #fecaca",
                                  background: "#fef2f2",
                                  color: "#b91c1c",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Reject KYC
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={updatingUserId === u._id}
                              onClick={() => handleBlockToggle(u)}
                              style={{
                                padding: "6px 10px",
                                borderRadius: "6px",
                                border: "1px solid #cbd5e1",
                                background: "#ffffff",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              {u.isBlocked ? "Unblock" : "Block"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* ADD / EDIT VEHICLE MODAL */}
      {vehicleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 50,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "640px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#ffffff",
              borderRadius: "16px",
              padding: "24px",
              boxShadow: "0 24px 50px -12px rgba(15, 23, 42, 0.25)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
              <h3 style={{ margin: 0, fontSize: "20px", fontWeight: 800 }}>
                {editingVehicleId ? "Edit Vehicle" : "Add New Vehicle"}
              </h3>
              <button
                type="button"
                onClick={() => setVehicleModalOpen(false)}
                style={{ border: "none", background: "transparent", fontSize: "18px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Vehicle Name *
                </label>
                <input
                  required
                  value={vehicleForm.name}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Honda Activa 6G"
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Brand *
                </label>
                <input
                  required
                  value={vehicleForm.brand}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, brand: e.target.value }))}
                  placeholder="e.g. Honda"
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Registration Number *
                </label>
                <input
                  required
                  value={vehicleForm.registrationNumber}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, registrationNumber: e.target.value }))}
                  placeholder="e.g. CH01MR0201"
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Pickup Hub *
                </label>
                <select
                  value={vehicleForm.hub}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, hub: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#fff" }}
                >
                  {HUB_LOCATIONS.map((h) => (
                    <option key={h.id} value={h.name}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Category
                </label>
                <select
                  value={vehicleForm.category}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, category: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#fff" }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Fuel Type
                </label>
                <select
                  value={vehicleForm.fuelType}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, fuelType: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#fff" }}
                >
                  {FUEL_TYPES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Transmission
                </label>
                <select
                  value={vehicleForm.transmission}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, transmission: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#fff" }}
                >
                  {TRANSMISSIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Status
                </label>
                <select
                  value={vehicleForm.status}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, status: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#fff" }}
                >
                  {VEHICLE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  3-Hour Slot (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={vehicleForm.slot3h}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, slot3h: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Hourly Rate (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={vehicleForm.hourly}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, hourly: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Daily Rate (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={vehicleForm.daily}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, daily: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Security Deposit (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={vehicleForm.securityDeposit}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, securityDeposit: e.target.value }))}
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                  Image URL
                </label>
                <input
                  value={vehicleForm.imageUrl}
                  onChange={(e) => setVehicleForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="https://..."
                  style={{ width: "100%", padding: "9px 11px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={() => setVehicleModalOpen(false)}
                  style={{
                    padding: "10px 16px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={vehicleSaving}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#16A34A",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: vehicleSaving ? "not-allowed" : "pointer",
                  }}
                >
                  {vehicleSaving ? "Saving..." : editingVehicleId ? "Save Changes" : "Create Vehicle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
