const configuredApiBase = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const normalizedApiBase = configuredApiBase.replace(/\/+$/, "");

export const API_ROOT = normalizedApiBase.endsWith("/api")
  ? normalizedApiBase
  : `${normalizedApiBase}/api`;
