import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API_ROOT, SESSION_EXPIRED_EVENT } from "../utils/apiBase";

const AuthContext = createContext(null);
const STORAGE_KEY = "motoride_auth_v1";
const ADMIN_STORAGE_KEY = "motoride_admin_auth_v1";
const WISHLIST_STORAGE_KEY = "motoride_wishlist_v1";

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

const STAFF_ACCOUNTS = [
  { id: "STF-01", name: "Admin Lead", email: "admin@motoride.in", role: "admin" },
  { id: "STF-02", name: "Fleet Lead", email: "fleet@motoride.in", role: "fleet" },
  { id: "STF-03", name: "Support Lead", email: "support@motoride.in", role: "support" },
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

function isJwtValid(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return false;
  const parts = rawToken.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function loadSavedToken() {
  try {
    const raw = localStorage.getItem("token") || "";
    if (!raw) return "";
    if (!isJwtValid(raw)) {
      localStorage.removeItem("token");
      return "";
    }
    return raw;
  } catch {
    return "";
  }
}

function loadSavedAdminSession() {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return { token: "", user: null };
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !isJwtValid(parsed.token) || parsed?.user?.role !== "admin") {
      localStorage.removeItem(ADMIN_STORAGE_KEY);
      return { token: "", user: null };
    }
    return { token: parsed.token, user: parsed.user };
  } catch {
    return { token: "", user: null };
  }
}

export function AuthProvider({ children }) {
  const saved = loadSavedState();

  const [users, setUsers] = useState(() => {
    const base = saved?.users;
    if (!Array.isArray(base) || base.length === 0) return INITIAL_DIRECTORY;
    const byId = new Map(INITIAL_DIRECTORY.map((u) => [u.id, u]));
    return base.map((u) => ({
      ...(byId.get(u.id) || {}),
      ...u,
      licenseExpiry: u.licenseExpiry || byId.get(u.id)?.licenseExpiry || "2028-06-30",
    }));
  });
  const [token, setToken] = useState(() => {
    const direct = loadSavedToken();
    if (direct) return direct;
    return isJwtValid(saved?.token) ? saved.token : "";
  });
  const [customerSession, setCustomerSession] = useState(() => {
    const initialToken = loadSavedToken() || (isJwtValid(saved?.token) ? saved.token : "");
    if (!saved?.customerSession) {
      return { isAuthenticated: false, userId: INITIAL_DIRECTORY[0].id };
    }
    return {
      ...saved.customerSession,
      isAuthenticated: Boolean(saved.customerSession.isAuthenticated && isJwtValid(initialToken)),
    };
  });
  const [staffSession, setStaffSession] = useState(
    saved?.staffSession || { isAuthenticated: false, staff: null }
  );
  const [adminSession, setAdminSession] = useState(() => loadSavedAdminSession());
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState(() => {
    const hadSession = Boolean(saved?.customerSession?.isAuthenticated);
    const initialToken = loadSavedToken() || (isJwtValid(saved?.token) ? saved.token : "");
    return hadSession && !isJwtValid(initialToken)
      ? "Your session has expired. Please log in again."
      : "";
  });
  const [wishlist, setWishlist] = useState(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota issues
    }
  }, [wishlist]);

  const hasValidToken = isJwtValid(token);
  const isCustomerAuthenticated = Boolean(customerSession.isAuthenticated && hasValidToken);

  const expireCustomerSession = useCallback((message = "Your session has expired. Please log in again.") => {
    try {
      localStorage.removeItem("token");
    } catch {
      // Ignore storage errors
    }
    setToken("");
    setCustomerSession((prev) => ({ ...prev, isAuthenticated: false }));
    setSessionExpiredMessage(message);
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage("");
  }, []);

  const toggleWishlist = useCallback(
    async (vehicleId) => {
      const idStr = String(vehicleId || "").trim();
      if (!idStr) return;
      setWishlist((prev) =>
        prev.includes(idStr) ? prev.filter((id) => id !== idStr) : [...prev, idStr]
      );

      const activeToken = token || localStorage.getItem("token") || "";
      if (!activeToken || !customerSession.isAuthenticated || !/^[a-f\d]{24}$/i.test(idStr)) {
        return;
      }
      try {
        const response = await fetch(`${API_ROOT}/auth/wishlist/${idStr}`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (response.status === 401) {
          expireCustomerSession();
          return;
        }
        const data = await response.json().catch(() => null);
        if (response.ok && Array.isArray(data?.wishlist)) {
          setWishlist(data.wishlist.map(String));
        }
      } catch {
        // Keep optimistic local wishlist when offline
      }
    },
    [token, customerSession.isAuthenticated, expireCustomerSession]
  );

  useEffect(() => {
    const onSessionExpired = () => expireCustomerSession();
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  }, [expireCustomerSession]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ users, customerSession, staffSession, token })
      );
    } catch {
      // Ignore storage quota issues in restricted browsers
    }
  }, [users, customerSession, staffSession, token]);

  const activeCustomer = isCustomerAuthenticated
    ? users.find((u) => u.id === customerSession.userId) || null
    : null;

  // Backward-compatible user object for existing customer screens
  const user = activeCustomer
    ? {
        ...activeCustomer,
        isAuthenticated: true,
        role: staffSession.isAuthenticated ? staffSession.staff.role : activeCustomer.role || "customer",
      }
    : {
        id: "",
        name: "",
        email: "",
        phone: "",
        kycStatus: "pending",
        isAuthenticated: false,
        role: staffSession.isAuthenticated ? staffSession.staff.role : "customer",
      };

  const saveBackendSession = ({ token: authToken, user: authenticatedUser }) => {
    const userId = String(authenticatedUser?.id || authenticatedUser?._id || "");
    if (!authToken || !userId) {
      throw new Error("The authentication response did not include a token and user.");
    }

    const existingUser = users.find(
      (item) =>
        item.id === userId ||
        item.email?.toLowerCase() === authenticatedUser.email?.toLowerCase()
    );
    const savedUser = {
      ...existingUser,
      ...authenticatedUser,
      id: userId,
      kycStatus: authenticatedUser.isBlocked
        ? "blocked"
        : authenticatedUser.kycStatus || existingUser?.kycStatus || "pending",
      drivingLicenceNo:
        authenticatedUser.drivingLicenceNo ||
        authenticatedUser.drivingLicenseNumber ||
        existingUser?.drivingLicenceNo ||
        "",
      kycNote:
        authenticatedUser.kycNote ??
        authenticatedUser.kycRejectionReason ??
        existingUser?.kycNote ??
        "",
    };

    localStorage.setItem("token", authToken);
    setToken(authToken);
    setSessionExpiredMessage("");
    if (Array.isArray(authenticatedUser.wishlist)) {
      setWishlist(authenticatedUser.wishlist.map(String));
    }
    setUsers((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.id === userId ||
          item.email?.toLowerCase() === authenticatedUser.email?.toLowerCase()
      );
      if (existingIndex < 0) return [savedUser, ...prev];
      return prev.map((item, index) =>
        index === existingIndex ? { ...item, ...savedUser } : item
      );
    });
    setCustomerSession({ isAuthenticated: true, userId });
  };

  const clearBackendSession = () => {
    localStorage.removeItem("token");
    setToken("");
  };

  const loginWithOtp = async ({ phone, otp }) => {
    const response = await fetch(`${API_ROOT}/auth/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, otp }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.token || !data?.user) {
      throw new Error(data?.message || `OTP verification failed (HTTP ${response.status}).`);
    }
    saveBackendSession(data);
    return data;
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

    clearBackendSession();
    setUsers((prev) => [newUser, ...prev]);
    setCustomerSession({ isAuthenticated: true, userId: newId });
  };

  const logoutUser = () => {
    clearBackendSession();
    setCustomerSession((prev) => ({ ...prev, isAuthenticated: false }));
  };

  const loginStaff = ({ email, role }) => {
    const matched =
      STAFF_ACCOUNTS.find(
        (s) => s.email.toLowerCase() === (email || "").trim().toLowerCase()
      ) || {
        id: "STF-CUSTOM",
        name: role === "fleet" ? "Fleet Manager" : role === "support" ? "Support Executive" : "System Admin",
        email: email || "staff@motoride.in",
        role: role || "admin",
      };

    setStaffSession({
      isAuthenticated: true,
      staff: { ...matched, role: role || matched.role },
    });
  };

  const logoutStaff = () => {
    setStaffSession({ isAuthenticated: false, staff: null });
  };

  const saveAdminSession = ({ token: nextAdminToken, user: nextAdminUser }) => {
    if (!nextAdminToken || nextAdminUser?.role !== "admin") {
      throw new Error("Admin privileges are required.");
    }
    const next = { token: nextAdminToken, user: nextAdminUser };
    try {
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
    setAdminSession(next);
  };

  const logoutAdmin = () => {
    try {
      localStorage.removeItem(ADMIN_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setAdminSession({ token: "", user: null });
  };

  const updateProfile = (updates) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === activeCustomer?.id ? { ...u, ...updates } : u))
    );
  };

  // One-time KYC: once verified, keeps verified state unless reset/blocked/rejected
  const refreshCustomerProfile = useCallback(async () => {
    const activeToken = token || localStorage.getItem("token") || "";
    if (!activeToken || !customerSession.isAuthenticated) {
      return { ok: false, skipped: true };
    }
    try {
      const response = await fetch(`${API_ROOT}/auth/me`, {
        headers: {
          Authorization: `Bearer ${activeToken}`,
        },
      });
      if (response.status === 401) {
        expireCustomerSession();
        return { ok: false, unauthorized: true };
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.user) {
        return { ok: false, error: data?.message || "Failed to refresh profile." };
      }
      const remoteUser = data.user;
      const remoteId = remoteUser.id || remoteUser._id;
      setUsers((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.id === remoteId ||
            item.email?.toLowerCase() === remoteUser.email?.toLowerCase()
        );
        const mapped = {
          ...(existingIndex >= 0 ? prev[existingIndex] : {}),
          ...remoteUser,
          id: remoteId,
          kycStatus: remoteUser.isBlocked ? "blocked" : remoteUser.kycStatus || "pending",
          drivingLicenceNo:
            remoteUser.drivingLicenceNo ||
            remoteUser.drivingLicenseNumber ||
            (existingIndex >= 0 ? prev[existingIndex].drivingLicenceNo : "") ||
            "",
          kycNote:
            remoteUser.kycNote ??
            remoteUser.kycRejectionReason ??
            "",
        };
        if (existingIndex < 0) return [mapped, ...prev];
        return prev.map((item, idx) => (idx === existingIndex ? mapped : item));
      });
      if (Array.isArray(remoteUser.wishlist)) {
        setWishlist(remoteUser.wishlist.map(String));
      }
      return { ok: true, user: remoteUser };
    } catch (error) {
      return { ok: false, error: error?.message || "Network error refreshing profile." };
    }
  }, [token, customerSession.isAuthenticated, expireCustomerSession]);

  useEffect(() => {
    if (token && customerSession.isAuthenticated) {
      refreshCustomerProfile();
    }
  }, [token, customerSession.isAuthenticated, refreshCustomerProfile]);

  const submitKycVerification = async ({
    name,
    email,
    drivingLicenceNo,
    kycMethod,
    emergencyContactName,
    emergencyContactPhone,
    dlFrontFile,
    dlBackFile,
    dlFrontImage,
    dlBackImage,
    selfieMatched,
    emergencyOnly = false,
  }) => {
    const activeToken = token || localStorage.getItem("token") || "";

    if (activeToken) {
      try {
        const response = await fetch(`${API_ROOT}/auth/kyc`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify({
            name,
            drivingLicenseNumber: drivingLicenceNo,
            dlFrontFile,
            dlBackFile,
            dlFrontImage,
            dlBackImage,
            kycMethod,
            selfieMatched: Boolean(selfieMatched),
            emergencyContactName,
            emergencyContactPhone,
            emergencyOnly,
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) {
          expireCustomerSession();
          return {
            ok: false,
            unauthorized: true,
            error: "Your session has expired. Please log in again.",
          };
        }
        if (!response.ok || !data?.user) {
          return {
            ok: false,
            error: data?.message || `Failed to submit KYC (HTTP ${response.status}).`,
          };
        }

        const remoteUser = data.user;
        const remoteId = remoteUser.id || remoteUser._id;
        setUsers((prev) =>
          prev.map((u) =>
            u.id === activeCustomer?.id || u.id === remoteId
              ? {
                  ...u,
                  ...remoteUser,
                  id: remoteId || u.id,
                  drivingLicenceNo:
                    remoteUser.drivingLicenseNumber || drivingLicenceNo || u.drivingLicenceNo,
                  kycMethod: remoteUser.kycMethod ?? kycMethod ?? u.kycMethod,
                  dlFrontFile: remoteUser.dlFrontFile ?? dlFrontFile ?? u.dlFrontFile,
                  dlBackFile: remoteUser.dlBackFile ?? dlBackFile ?? u.dlBackFile,
                  dlFrontImage: remoteUser.dlFrontImage ?? dlFrontImage ?? u.dlFrontImage,
                  dlBackImage: remoteUser.dlBackImage ?? dlBackImage ?? u.dlBackImage,
                  selfieMatched: Boolean(remoteUser.selfieMatched ?? selfieMatched ?? u.selfieMatched),
                  kycStatus: remoteUser.isBlocked ? "blocked" : remoteUser.kycStatus,
                  kycNote: remoteUser.kycRejectionReason ?? "",
                }
              : u
          )
        );
        return { ok: true, user: remoteUser, message: data.message };
      } catch (error) {
        return {
          ok: false,
          error: error?.message || "Unable to reach server to submit KYC.",
        };
      }
    }

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== activeCustomer?.id) return u;
        const nextStatus =
          u.kycStatus === "blocked"
            ? "blocked"
            : u.kycStatus === "verified" && emergencyOnly
            ? "verified"
            : "pending";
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
          kycNote: nextStatus === "pending" ? "" : u.kycNote,
        };
      })
    );
    return { ok: true, localOnly: true };
  };

  const verifyKyc = () => {
    if (!activeCustomer?.id) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === activeCustomer.id
          ? { ...u, kycStatus: "verified", kycNote: "Verified for one-time KYC." }
          : u
      )
    );
  };

  const resetKyc = () => {
    if (!activeCustomer?.id) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === activeCustomer.id
          ? { ...u, kycStatus: "pending", selfieMatched: false, kycNote: "Reset to pending." }
          : u
      )
    );
  };

  const reviewUserKyc = (userId, nextStatus, kycNote = "") => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              kycStatus: nextStatus,
              selfieMatched: nextStatus === "verified" ? true : u.selfieMatched,
              kycNote: kycNote || u.kycNote,
            }
          : u
      )
    );
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        users,
        wishlist,
        toggleWishlist,
        sessionExpiredMessage,
        clearSessionExpiredMessage,
        isCustomerLoggedIn: isCustomerAuthenticated,
        isStaffLoggedIn: staffSession.isAuthenticated,
        staffUser: staffSession.staff,
        adminToken: adminSession.token,
        adminUser: adminSession.user,
        isAdminLoggedIn: Boolean(adminSession.token && adminSession.user?.role === "admin"),
        saveBackendSession,
        saveAdminSession,
        logoutAdmin,
        loginWithOtp,
        registerUser,
        logoutUser,
        loginStaff,
        logoutStaff,
        updateProfile,
        refreshCustomerProfile,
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