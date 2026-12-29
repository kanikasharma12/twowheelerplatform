const configuredApiBase =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITEAPIURL ||
  "https://twowheelerplatform.onrender.com/api";
const normalizedApiBase = configuredApiBase.replace(/\/+$/, "");

export const API_ROOT = normalizedApiBase.endsWith("/api")
  ? normalizedApiBase
  : `${normalizedApiBase}/api`;

export const SESSION_EXPIRED_EVENT = "motoride:session-expired";

export function notifySessionExpired() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
}
