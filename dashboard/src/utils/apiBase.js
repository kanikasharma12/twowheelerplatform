const configuredApiBase =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITEAPIURL ||
  "https://twowheelerplatform.onrender.com/api";
const normalizedApiBase = configuredApiBase.replace(/\/+$/, "");

export const API_ROOT = normalizedApiBase.endsWith("/api")
  ? normalizedApiBase
  : `${normalizedApiBase}/api`;
