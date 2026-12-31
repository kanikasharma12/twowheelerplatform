import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API_ROOT } from "../utils/apiBase";

const BRANDING_CACHE_KEY = "motoride_branding_v1";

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

function loadCachedBranding() {
  try {
    const raw = localStorage.getItem(BRANDING_CACHE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_BRANDING, ...(parsed || {}) };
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
    if (iconEl.getAttribute("href") !== targetHref) {
      iconEl.setAttribute("href", targetHref);
    }
  }
}

const BrandingContext = createContext({
  branding: DEFAULT_BRANDING,
  brandingLoading: false,
  refreshBranding: async () => {},
  applyBranding: () => {},
});

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(() => loadCachedBranding());
  const [brandingLoading, setBrandingLoading] = useState(false);

  const applyBranding = useCallback((nextData) => {
    const merged = { ...DEFAULT_BRANDING, ...(nextData || {}) };
    setBranding(merged);
    syncBrandingToDom(merged);
    try {
      localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const refreshBranding = useCallback(
    async (signal) => {
      setBrandingLoading(true);
      try {
        const res = await fetch(`${API_ROOT}/settings/branding`, { signal });
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (data?.branding) {
          applyBranding(data.branding);
        }
      } catch {
        // Keep cached or default branding silently
      } finally {
        setBrandingLoading(false);
      }
    },
    [applyBranding]
  );

  useEffect(() => {
    syncBrandingToDom(branding);
  }, [branding]);

  useEffect(() => {
    const controller = new AbortController();
    refreshBranding(controller.signal);
    return () => controller.abort();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider
      value={{
        branding,
        brandingLoading,
        refreshBranding,
        applyBranding,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
