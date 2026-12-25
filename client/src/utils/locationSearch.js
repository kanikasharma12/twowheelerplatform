const CACHE_TTL_MS = 5 * 60 * 1000;
const PLACE_CACHE = new Map();

const POPULAR_CITIES = [
  { primary: "Chandigarh", secondary: "Chandigarh, India", lat: 30.7333, lng: 76.7794 },
  { primary: "Mohali", secondary: "Sahibzada Ajit Singh Nagar, Punjab", lat: 30.7046, lng: 76.7179 },
  { primary: "Panchkula", secondary: "Haryana, India", lat: 30.6942, lng: 76.8606 },
  { primary: "Zirakpur", secondary: "Punjab, India", lat: 30.6425, lng: 76.8173 },
  { primary: "Kharar", secondary: "Punjab, India", lat: 30.7463, lng: 76.6469 },
  { primary: "Manali", secondary: "Himachal Pradesh, India", lat: 32.2432, lng: 77.1892 },
  { primary: "Shimla", secondary: "Himachal Pradesh, India", lat: 31.1048, lng: 77.1734 },
  { primary: "New Delhi", secondary: "Delhi, India", lat: 28.6139, lng: 77.209 },
  { primary: "Gurugram", secondary: "Haryana, India", lat: 28.4595, lng: 77.0266 },
  { primary: "Jaipur", secondary: "Rajasthan, India", lat: 26.9124, lng: 75.7873 },
];

export function rankPlaceMatch(primary, secondary, qLower, qTokens, numberTokens, isIndia = true) {
  const fullText = `${primary} ${secondary}`.toLowerCase();
  let score = isIndia ? 20 : 0;
  if (primary.toLowerCase() === qLower) score += 60;
  else if (primary.toLowerCase().startsWith(qLower)) score += 35;
  else if (fullText.includes(qLower)) score += 25;

  for (const token of qTokens) {
    if (fullText.includes(token)) score += 8;
  }

  if (numberTokens.length > 0) {
    const matchedAllNumbers = numberTokens.every((numTok) => {
      const escaped = numTok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return (
        new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(fullText) ||
        fullText.includes(numTok)
      );
    });
    score += matchedAllNumbers ? 60 : -100;
  }

  return score;
}

export function getInstantLocationMatches(query, hubs = []) {
  const q = String(query || "").trim();
  if (!q) return [];
  const qLower = q.toLowerCase();
  const qTokens = qLower.split(/\s+/).filter(Boolean);
  const numberTokens = qTokens.filter((t) => /\d/.test(t));

  const hubEntries = (Array.isArray(hubs) ? hubs : []).map((hub) => ({
    id: `hub-${hub.id}`,
    primary: hub.name,
    secondary: hub.address || `${hub.area || "Chandigarh"}`,
    label: `${hub.name}, ${hub.area || "Chandigarh"}`,
    address: hub.address || hub.name,
    lat: typeof hub.lat === "number" ? hub.lat : null,
    lng: typeof hub.lng === "number" ? hub.lng : null,
  }));

  const cityEntries = POPULAR_CITIES.map((city, idx) => ({
    id: `city-${idx}`,
    primary: city.primary,
    secondary: city.secondary,
    label: `${city.primary}, ${city.secondary.split(",")[0]}`,
    address: `${city.primary}, ${city.secondary}`,
    lat: city.lat,
    lng: city.lng,
  }));

  const allEntries = [...hubEntries, ...cityEntries];
  const exactMatches = allEntries.filter((entry) => {
    const haystack = `${entry.primary} ${entry.secondary} ${entry.address}`.toLowerCase();
    return qTokens.every((token) => haystack.includes(token));
  });

  const candidateEntries =
    exactMatches.length > 0
      ? exactMatches
      : allEntries.filter((entry) => {
          const haystack = `${entry.primary} ${entry.secondary} ${entry.address}`.toLowerCase();
          return qTokens.some((token) => token.length >= 3 && haystack.includes(token));
        });

  return candidateEntries
    .map((entry) => ({
      ...entry,
      score: rankPlaceMatch(entry.primary, entry.secondary, qLower, qTokens, numberTokens, true),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function buildFallbackQueries(query) {
  const clean = String(query || "").trim();
  const variants = [clean];
  const withoutSubSectorLetter = clean.replace(/\b(\d+)[a-z]\b/gi, "$1").trim();
  if (withoutSubSectorLetter && withoutSubSectorLetter.toLowerCase() !== clean.toLowerCase()) {
    variants.push(withoutSubSectorLetter);
  }
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    const lastWord = words[words.length - 1];
    if (lastWord.length >= 3 && !variants.some((v) => v.toLowerCase() === lastWord.toLowerCase())) {
      variants.push(lastWord);
    }
  }
  return variants;
}

export function getCachedPlaces(query) {
  const key = String(query || "").trim().toLowerCase();
  if (!key) return null;
  const cached = PLACE_CACHE.get(key);
  if (!cached) return null;
  if (Date.now() - cached.ts > CACHE_TTL_MS) {
    PLACE_CACHE.delete(key);
    return null;
  }
  return cached.results;
}

function setCachedPlaces(query, results) {
  const key = String(query || "").trim().toLowerCase();
  if (!key || !Array.isArray(results) || results.length === 0) return;
  if (PLACE_CACHE.size > 60) {
    const oldestKey = PLACE_CACHE.keys().next().value;
    if (oldestKey) PLACE_CACHE.delete(oldestKey);
  }
  PLACE_CACHE.set(key, { ts: Date.now(), results });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4000, parentSignal) {
  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  if (parentSignal) {
    if (parentSignal.aborted) {
      timeoutController.abort();
    } else {
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }
  }

  const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: timeoutController.signal });
  } finally {
    clearTimeout(timer);
    if (parentSignal) {
      parentSignal.removeEventListener("abort", onParentAbort);
    }
  }
}

export async function searchLocations({ query, hubs = [], signal }) {
  const q = String(query || "").trim();
  if (!q) return [];

  const cached = getCachedPlaces(q);
  if (cached) return cached;

  const qLower = q.toLowerCase();
  const qTokens = qLower.split(/\s+/).filter(Boolean);
  const numberTokens = qTokens.filter((token) => /\d/.test(token));
  const googleMapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();
  const instantMatches = getInstantLocationMatches(q, hubs);

  let results = [];
  let hadProviderError = false;
  let warnedMissingKey = false;

  if (!googleMapsApiKey && !warnedMissingKey) {
    warnedMissingKey = true;
    console.warn(
      "[MotoRide LocationSearch] VITE_GOOGLE_MAPS_API_KEY is not set; falling back to Photon/Nominatim and local hubs."
    );
  }

  if (googleMapsApiKey) {
    try {
      const res = await fetchWithTimeout(
        "https://places.googleapis.com/v1/places:autocomplete",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": googleMapsApiKey,
            "X-Goog-FieldMask":
              "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat",
          },
          body: JSON.stringify({
            input: q,
            includedRegionCodes: ["in"],
            languageCode: "en",
          }),
        },
        4000,
        signal
      );
      if (!res.ok) throw new Error(`Google Places HTTP ${res.status}`);
      const data = await res.json();
      const suggestions = Array.isArray(data?.suggestions) ? data.suggestions : [];
      results = suggestions
        .map((item, index) => {
          const pred = item?.placePrediction;
          if (!pred) return null;
          const primary = pred.structuredFormat?.mainText?.text || pred.text?.text || "";
          const secondary = pred.structuredFormat?.secondaryText?.text || "";
          const fullAddress = pred.text?.text || [primary, secondary].filter(Boolean).join(", ");
          return {
            id: `gplaces-${pred.placeId || index}`,
            placeId: pred.placeId || "",
            primary: primary || fullAddress || q,
            secondary,
            label: primary && secondary ? `${primary}, ${secondary}` : fullAddress || q,
            address: fullAddress || q,
            lat: null,
            lng: null,
            score: 1000 - index,
          };
        })
        .filter((item) => Boolean(item && item.primary));
    } catch (err) {
      if (signal?.aborted) throw err;
      hadProviderError = true;
      console.warn("[MotoRide LocationSearch] Google Places failed:", err?.message || err);
    }
  }

  const queryVariants = buildFallbackQueries(q);

  if (results.length === 0) {
    for (const variant of queryVariants) {
      try {
        const res = await fetchWithTimeout(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(variant)}&limit=6&lang=en&lat=30.7333&lon=76.7794`,
          { headers: { Accept: "application/json" } },
          3800,
          signal
        );
        if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
        const data = await res.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        const mapped = features
          .map((feature, index) => {
            const props = feature?.properties || {};
            const coords = feature?.geometry?.coordinates || [];
            const lng = Number(coords[0]);
            const lat = Number(coords[1]);
            const primary =
              props.name ||
              props.street ||
              props.district ||
              props.locality ||
              props.city ||
              props.town ||
              "";
            const cityPart = props.city || props.town || props.county || "";
            const secondaryParts = [
              cityPart && cityPart !== primary ? cityPart : "",
              props.state || "",
              props.postcode || "",
            ].filter(Boolean);
            const secondary = secondaryParts.join(", ");
            const isIndia = props.countrycode === "IN" || props.country === "India";
            const labelParts = [primary, cityPart && cityPart !== primary ? cityPart : props.state].filter(Boolean);
            return {
              id: `photon-${props.osm_id || index}-${lat}-${lng}`,
              primary: primary || secondary || variant,
              secondary,
              label: labelParts.join(", ") || secondary || variant,
              address: [primary, secondary].filter(Boolean).join(", "),
              lat: Number.isFinite(lat) ? lat : null,
              lng: Number.isFinite(lng) ? lng : null,
              score: rankPlaceMatch(primary, secondary, qLower, qTokens, numberTokens, isIndia),
            };
          })
          .filter((item) => Boolean(item.primary));
        hadProviderError = false;
        if (mapped.length > 0) {
          results = mapped;
          break;
        }
      } catch (err) {
        if (signal?.aborted) throw err;
        hadProviderError = true;
        console.warn("[MotoRide LocationSearch] Photon lookup failed:", err?.message || err);
      }
    }
  }

  if (results.length === 0) {
    for (const variant of queryVariants) {
      try {
        const res = await fetchWithTimeout(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(variant)}&countrycodes=in&limit=6&addressdetails=1`,
          { headers: { Accept: "application/json" } },
          3800,
          signal
        );
        if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
        const rows = await res.json();
        if (Array.isArray(rows)) {
          const mapped = rows
            .map((row, index) => {
              const addr = row?.address || {};
              const primary =
                row.name ||
                addr.suburb ||
                addr.neighbourhood ||
                addr.road ||
                addr.city ||
                addr.town ||
                addr.village ||
                (row.display_name ? row.display_name.split(",")[0].trim() : "");
              const cityPart = addr.city || addr.town || addr.state_district || addr.county || "";
              const secondaryParts = [
                cityPart && cityPart !== primary ? cityPart : "",
                addr.state || "",
                addr.postcode || "",
              ].filter(Boolean);
              const secondary = secondaryParts.join(", ");
              const lat = Number(row.lat);
              const lng = Number(row.lon);
              const labelParts = [primary, cityPart && cityPart !== primary ? cityPart : addr.state].filter(Boolean);
              return {
                id: `nom-${row.place_id || index}-${lat}-${lng}`,
                primary: primary || secondary || variant,
                secondary,
                label: labelParts.join(", ") || secondary || variant,
                address: row.display_name || [primary, secondary].filter(Boolean).join(", "),
                lat: Number.isFinite(lat) ? lat : null,
                lng: Number.isFinite(lng) ? lng : null,
                score: rankPlaceMatch(primary, secondary, qLower, qTokens, numberTokens, true),
              };
            })
            .filter((item) => Boolean(item.primary));
          if (mapped.length > 0) {
            results = mapped;
            break;
          }
        }
        hadProviderError = false;
      } catch (err) {
        if (signal?.aborted) throw err;
        console.warn("[MotoRide LocationSearch] Nominatim lookup failed:", err?.message || err);
        if (hadProviderError && instantMatches.length === 0) {
          throw err;
        }
      }
    }
  }

  const finalResults =
    results.length > 0 ? [...results].sort((a, b) => b.score - a.score) : instantMatches;
  setCachedPlaces(q, finalResults);
  return finalResults;
}
