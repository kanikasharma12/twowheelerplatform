import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API_ROOT } from "../utils/apiBase";

const AuthContext = createContext(null);
const STORAGE_KEY = "motoride_auth_v1";
const STAFF_TOKEN_KEY = "motoride_admin_token_v1";

const INITIAL_DIRECTORY = [
  {
    id: "USR-101",
    name: "Aarav Sharma",
    email: "aarav.sharma@example.com",
    phone: "+91 98765 43210",
    emergencyContactName: "Rohan Sharma",
    emergencyContactPhone: "+91 98765 00000",
    kycStatus: "pending",
    kycMethod: "DigiLocker / Offline Mask",
    drivingLicenceNo: "HR06 20230012345",
    licenseExpiry: "2026-12-28",
    maskedIdNo: "XXXX-XXXX-4821",
    dlFrontFile: "dl-front-aarav.jpg",
    dlBackFile: "dl-back-aarav.jpg",
    selfieMatched: false,
    kycNote: "",
  },
  {
    id: "USR-102",
    name: "Priya Nair",
    email: "priya.nair@example.com",
    phone: "+91 98112 77440",
    emergencyContactName: "Meera Nair",
    emergencyContactPhone: "+91 98112 00112",
    kycStatus: "verified",
    kycMethod: "DigiLocker / Offline Mask",
    drivingLicenceNo: "CH01 20210045912",
    licenseExpiry: "2028-09-15",
    maskedIdNo: "XXXX-XXXX-9104",
    dlFrontFile: "dl-front-priya.jpg",
    dlBackFile: "dl-back-priya.jpg",
    selfieMatched: true,
    kycNote: "Verified via DigiLocker match.",
  },
  {
    id: "USR-103",
    name: "Kabir Mehta",
    email: "kabir.mehta@example.com",
    phone: "+91 97800 55123",
    emergencyContactName: "Vikram Mehta",
    emergencyContactPhone: "+91 97800 00999",
    kycStatus: "pending",
    kycMethod: "DL + Offline Aadhaar",
    drivingLicenceNo: "PB10 20200088123",
    licenseExpiry: "2026-11-18",
    maskedIdNo: "XXXX-XXXX-3372",
    dlFrontFile: "dl-front-kabir.jpg",
    dlBackFile: "dl-back-kabir.jpg",
    selfieMatched: false,
    kycNote: "Awaiting selfie & DL expiry renewal check.",
  },
  {
    id: "USR-104",
    name: "Rohan Verma",
    email: "rohan.verma@example.com",
    phone: "+91 91234 56780",
    emergencyContactName: "Anil Verma",
    emergencyContactPhone: "+91 91234 00120",
    kycStatus: "verified",
    kycMethod: "DigiLocker / Offline Mask",
    drivingLicenceNo: "DL04 20220067410",
    licenseExpiry: "2029-04-20",
    maskedIdNo: "XXXX-XXXX-6619",
    dlFrontFile: "dl-front-rohan.jpg",
    dlBackFile: "dl-back-rohan.jpg",
    selfieMatched: true,
    kycNote: "Verified via DigiLocker match.",
  },
  {
    id: "USR-105",
    name: "Sneha Kulkarni",
    email: "sneha.kulkarni@example.com",
    phone: "+91 98201 66230",
    emergencyContactName: "Prakash Kulkarni",
    emergencyContactPhone: "+91 98201 00412",
    kycStatus: "rejected",
    kycMethod: "Manual DL Upload",
    drivingLicenceNo: "MH12 20190031984",
    licenseExpiry: "2027-07-08",
    maskedIdNo: "XXXX-XXXX-1940",
    dlFrontFile: "dl-front-sneha.jpg",
    dlBackFile: "dl-back-sneha.jpg",
    selfieMatched: false,
    kycNote: "Blurry DL back image — re-upload requested.",
  },
];

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function loadSavedStaffSession(saved) {
  const token =
    sessionStorage.getItem(STAFF_TOKEN_KEY) ||
    localStorage.getItem(STAFF_TOKEN_KEY) ||
    "";
  const staff = saved?.staffSession?.staff || null;
  if (!token || staff?.role !== "admin") {
    return { isAuthenticated: false, staff: null, token: "" };
  }
  return { isAuthenticated: true, staff, token };
}

function mapBackendUser(u) {
  return {
    id: String(u._id || u.id),
    _id: String(u._id || u.id),
    name: u.name || "",
    email: u.email || "",
    phone: u.phone || "",
    emergencyContactName: u.emergencyContactName || "",
    emergencyContactPhone: u.emergencyContactPhone || "",
    kycStatus: u.isBlocked ? "blocked" : u.kycStatus || "pending",
    rawKycStatus: u.kycStatus || "pending",
    isBlocked: Boolean(u.isBlocked),
    kycMethod: u.kycMethod || "DigiLocker / Offline Mask",
    drivingLicenceNo: u.drivingLicenseNumber || "",
    licenseExpiry: u.licenseExpiry || "2028-06-30",
    maskedIdNo: u.maskedIdNo || "",
    dlFrontFile: u.dlFrontFile || "",
    dlBackFile: u.dlBackFile || "",
    dlFrontImage: u.dlFrontImage || "",
    dlBackImage: u.dlBackImage || "",
    selfieMatched: Boolean(u.selfieMatched ?? u.kycStatus === "verified"),
    kycSubmittedAt: u.kycSubmittedAt || null,
    kycNote: u.kycRejectionReason || "",
  };
}

export function AuthProvider({ children }) {
  const saved = loadSavedState();

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [customerSession, setCustomerSession] = useState(
    saved?.customerSession || { isAuthenticated: false, userId: INITIAL_DIRECTORY[0].id }
  );
  const [staffSession, setStaffSession] = useState(() => loadSavedStaffSession(saved));

  const fetchBackendUsers = async (tokenOverride) => {
    const activeToken = tokenOverride || staffSession.token;
    if (!activeToken) return;
    setUsersLoading(true);
    setUsersError("");
    try {
      const response = await fetch(`${API_ROOT}/admin/users`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      const data = await response.json().catch(() => null);
      if (response.status === 401 || response.status === 403) {
        try {
          localStorage.removeItem(STAFF_TOKEN_KEY);
          sessionStorage.removeItem(STAFF_TOKEN_KEY);
        } catch {
          // Ignore storage errors
        }
        setStaffSession({ isAuthenticated: false, staff: null, token: "" });
        return;
      }
      if (!response.ok) {
        throw new Error(data?.message || `Failed to load users (HTTP ${response.status})`);
      }
      setUsers((Array.isArray(data?.users) ? data.users : []).map(mapBackendUser));
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (staffSession.isAuthenticated && staffSession.token && staffSession.staff?.role === "admin") {
      fetchBackendUsers(staffSession.token);
    }
  }, [staffSession.isAuthenticated, staffSession.token, staffSession.staff?.role]);

  useEffect(() => {
    try {
      const safeStaffSession = {
        isAuthenticated: staffSession.isAuthenticated,
        staff: staffSession.staff,
        token: "",
      };
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ users, customerSession, staffSession: safeStaffSession })
      );
    } catch {
      // Ignore storage quota issues in restricted browsers
    }
  }, [users, customerSession, staffSession]);

  const activeCustomer =
    users.find((u) => u.id === customerSession.userId) || users[0];

  // Backward-compatible user object for existing customer screens
  const user = {
    ...activeCustomer,
    isAuthenticated: customerSession.isAuthenticated,
    role: staffSession.isAuthenticated ? staffSession.staff.role : "customer",
  };

  const loginWithOtp = (phone) => {
    const cleanPhone = (phone || "").trim();
    const matched =
      users.find((u) => u.phone.replace(/\s+/g, "") === cleanPhone.replace(/\s+/g, "")) ||
      activeCustomer;

    setCustomerSession({ isAuthenticated: true, userId: matched.id });
  };

  const registerUser = ({ name, email, phone, emergencyContactName, emergencyContactPhone }) => {
    const newId = `USR-${Date.now().toString().slice(-4)}`;
    const newUser = {
      id: newId,
      name: name || "New Rider",
      email: email || "",
      phone: phone || "+91 90000 00000",
      emergencyContactName: emergencyContactName || "",
      emergencyContactPhone: emergencyContactPhone || "",
      kycStatus: "pending",
      kycMethod: "DigiLocker / Offline Mask",
      drivingLicenceNo: "",
      maskedIdNo: "",
      dlFrontFile: "",
      dlBackFile: "",
      selfieMatched: false,
      kycNote: "KYC pending submission.",
    };

    setUsers((prev) => [newUser, ...prev]);
    setCustomerSession({ isAuthenticated: true, userId: newId });
  };

  const logoutUser = () => {
    setCustomerSession((prev) => ({ ...prev, isAuthenticated: false }));
  };

  const loginStaff = async ({ email, password, keepSignedIn = false }) => {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail || !password) {
      throw new Error("Email and password are required.");
    }

    let response;
    try {
      response = await fetch(`${API_ROOT}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
    } catch {
      throw new Error(`Cannot reach MotoRide server at ${API_ROOT}. Please check your connection or backend status.`);
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.message || `Invalid email or password (HTTP ${response.status}).`);
    }
    if (!data?.token || !data?.user) {
      throw new Error("Authentication response did not include a token and user.");
    }
    if (data.user.role !== "admin") {
      throw new Error("Access denied. Only accounts with admin role can sign in here.");
    }

    try {
      if (keepSignedIn) {
        localStorage.setItem(STAFF_TOKEN_KEY, data.token);
        sessionStorage.removeItem(STAFF_TOKEN_KEY);
      } else {
        sessionStorage.setItem(STAFF_TOKEN_KEY, data.token);
        localStorage.removeItem(STAFF_TOKEN_KEY);
      }
    } catch {
      // Ignore storage errors
    }

    setStaffSession({
      isAuthenticated: true,
      staff: data.user,
      token: data.token,
    });

    return data.user;
  };

  const logoutStaff = () => {
    try {
      localStorage.removeItem(STAFF_TOKEN_KEY);
      sessionStorage.removeItem(STAFF_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
    setStaffSession({ isAuthenticated: false, staff: null, token: "" });
  };

  const updateProfile = (updates) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === activeCustomer.id ? { ...u, ...updates } : u))
    );
  };

  // One-time KYC: once verified, keeps verified state unless reset/blocked/rejected
  const submitKycVerification = ({
    name,
    email,
    drivingLicenceNo,
    kycMethod,
    emergencyContactName,
    emergencyContactPhone,
    dlFrontFile,
    dlBackFile,
    selfieMatched,
  }) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== activeCustomer.id) return u;
        const nextStatus =
          u.kycStatus === "blocked"
            ? "blocked"
            : u.kycStatus === "verified"
            ? "verified"
            : "verified";
        return {
          ...u,
          name: name ?? u.name,
          email: email ?? u.email,
          drivingLicenceNo: drivingLicenceNo ?? u.drivingLicenceNo,
          kycMethod: kycMethod ?? u.kycMethod,
          emergencyContactName: emergencyContactName ?? u.emergencyContactName,
          emergencyContactPhone: emergencyContactPhone ?? u.emergencyContactPhone,
          dlFrontFile: dlFrontFile ?? u.dlFrontFile,
          dlBackFile: dlBackFile ?? u.dlBackFile,
          selfieMatched: Boolean(selfieMatched),
          kycStatus: nextStatus,
        };
      })
    );
  };

  const verifyKyc = () => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === activeCustomer.id
          ? { ...u, kycStatus: "verified", kycNote: "Verified for one-time KYC." }
          : u
      )
    );
  };

  const resetKyc = () => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === activeCustomer.id
          ? { ...u, kycStatus: "pending", selfieMatched: false, kycNote: "Reset to pending." }
          : u
      )
    );
  };

  const reviewUserKyc = async (userId, nextStatus, kycNote = "") => {
    const token = staffSession.token;
    if (!token) {
      return { ok: false, error: "Admin authentication token is missing." };
    }

    try {
      let response;
      if (nextStatus === "blocked" || nextStatus === "unblock") {
        response = await fetch(`${API_ROOT}/admin/users/${userId}/block`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isBlocked: nextStatus === "blocked" }),
        });
      } else {
        response = await fetch(`${API_ROOT}/admin/users/${userId}/kyc`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            kycStatus: nextStatus,
            rejectionReason: nextStatus === "rejected" ? kycNote : "",
          }),
        });
      }

      const data = await response.json().catch(() => null);
      if (response.status === 401 || response.status === 403) {
        logoutStaff();
        return { ok: false, error: data?.message || "Admin session expired. Please sign in again." };
      }
      if (!response.ok) {
        throw new Error(data?.message || `Failed to update user (HTTP ${response.status})`);
      }

      if (data?.user) {
        const mapped = mapBackendUser(data.user);
        setUsers((prev) => prev.map((u) => (u.id === mapped.id ? mapped : u)));
      }
      return { ok: true, user: data?.user };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Failed to update KYC." };
    }
  };

  const updateStaffSessionProfile = useCallback((updates = {}) => {
    setStaffSession((prev) => {
      if (!prev?.staff) return prev;
      const nextStaff = { ...prev.staff, ...updates };
      const nextSession = { ...prev, staff: nextStaff };
      try {
        const saved = loadSavedState() || {};
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...saved, staffSession: nextSession })
        );
      } catch {
        // Ignore storage errors
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("motoride:staff-profile-updated", { detail: nextStaff })
        );
      }
      return nextSession;
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleStorage = (event) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (parsed?.staffSession?.staff) {
          setStaffSession((prev) => ({
            ...prev,
            staff: { ...(prev?.staff || {}), ...parsed.staffSession.staff },
          }));
        }
      } catch {
        // Ignore malformed storage updates
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        usersLoading,
        usersError,
        refreshUsers: fetchBackendUsers,
        isCustomerLoggedIn: customerSession.isAuthenticated,
        isStaffLoggedIn: Boolean(
          staffSession.isAuthenticated &&
            staffSession.token &&
            staffSession.staff?.role === "admin"
        ),
        staffUser: staffSession.staff,
        staffToken: staffSession.token || "",
        loginWithOtp,
        registerUser,
        logoutUser,
        loginStaff,
        logoutStaff,
        updateStaffSessionProfile,
        updateProfile,
        submitKycVerification,
        verifyKyc,
        resetKyc,
        reviewUserKyc,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}