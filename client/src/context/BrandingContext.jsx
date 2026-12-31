import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API_ROOT } from "../utils/apiBase";

const BRANDING_CACHE_KEY = "motoride_branding_v1";
const API_ORIGIN = API_ROOT.replace(/\/api\/?$/, "");

export const DEFAULT_BRANDING = {
  primaryColor: "#16a34a",
  secondaryColor: "#0f172a",
  successColor: "#16a34a",
  warningColor: "#d97706",
  dangerColor: "#dc2626",
  logoUrl: "",
  faviconUrl: "",
  sidebarStyle: "default",
  loginBackground: "gradient",
  footerText: "© 2026 Powered by Vibrantick Infotech Solutions | All rights reserved.",
};

function normalizeAssetUrl(rawUrl, updatedAt) {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("blob:")) {
    return value;
  }
  const resolved = value.startsWith("/") ? `${API_ORIGIN}${value}` : value;
  if (!updatedAt) return resolved;
  const parsedTs = new Date(updatedAt).getTime();
  const versionToken =
    Number.isFinite(parsedTs) && parsedTs > 0
      ? String(parsedTs)
      : encodeURIComponent(String(updatedAt));
  return `${resolved}${resolved.includes("?") ? "&" : "?"}v=${versionToken}`;
}

function normalizeBrandingPayload(rawBranding) {
  const merged = { ...DEFAULT_BRANDING, ...(rawBranding || {}) };
  const updatedAt = rawBranding?.updatedAt || merged.updatedAt || "";
  return {
    ...merged,
    logoUrl: normalizeAssetUrl(merged.logoUrl, updatedAt),
    faviconUrl: normalizeAssetUrl(merged.faviconUrl, updatedAt),
  };
}

function loadCachedBranding() {
  try {
    const raw = localStorage.getItem(BRANDING_CACHE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw);
    return normalizeBrandingPayload(parsed);
  } catch {
    return DEFAULT_BRANDING;
  }
}

function syncBrandingToDom(nextBranding) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--brand-primary", nextBranding.primaryColor || DEFAULT_BRANDING.primaryColor);
  root.style.setProperty("--brand-secondary", nextBranding.secondaryColor || DEFAULT_BRANDING.secondaryColor);
  root.style.setProperty("--brand-success", nextBranding.successColor || DEFAULT_BRANDING.successColor);
  root.style.setProperty("--brand-warning", nextBranding.warningColor || DEFAULT_BRANDING.warningColor);
  root.style.setProperty("--brand-danger", nextBranding.dangerColor || DEFAULT_BRANDING.dangerColor);

  const iconEl = document.querySelector('link[rel="icon"]');
  if (iconEl) {
    const targetHref = nextBranding.faviconUrl ? nextBranding.faviconUrl : "/favicon.svg?v=2";
    const isSvg =
      targetHref.startsWith("data:image/svg+xml") || targetHref.toLowerCase().includes(".svg");
    if (isSvg) {
      iconEl.setAttribute("type", "image/svg+xml");
    } else {
      iconEl.removeAttribute("type");
    }
    if (iconEl.getAttribute("href") !== targetHref) {
      iconEl.setAttribute("href", targetHref);
    }
  }
}

const BrandingContext = createContext({
  branding: DEFAULT_BRANDING,
  refreshBranding: async () => {},
});

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(() => loadCachedBranding());

  const refreshBranding = useCallback(async (signal) => {
    try {
      const res = await fetch(`${API_ROOT}/settings/branding`, {
        signal,
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.branding) {
        const merged = normalizeBrandingPayload(data.branding);
        setBranding(merged);
        syncBrandingToDom(merged);
        try {
          localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch {
      // Keep default branding silently
    }
  }, []);

  useEffect(() => {
    syncBrandingToDom(branding);
  }, [branding]);

  useEffect(() => {
    const controller = new AbortController();
    refreshBranding(controller.signal);

    const handleFocus = () => {
      refreshBranding();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshBranding();
      }
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshBranding();
      }
    }, 15000);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider value={{ branding, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
