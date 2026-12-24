/**
 * MapTiler Geocoding & Directions Service
 * Uses official MapTiler APIs when VITE_MAPTILER_API_KEY / MAPTILER_API_KEY is configured.
 * Gracefully returns null/unavailable status if API key is missing or restricted — never fabricates data.
 */

const geocodeCache = new Map();
const routeCache = new Map();

function getMapTilerKey() {
  try {
    return (import.meta.env.VITE_MAPTILER_API_KEY || import.meta.env.MAPTILER_API_KEY || '').trim();
  } catch {
    return '';
  }
}

export function isMapTilerKeyAvailable() {
  const key = getMapTilerKey();
  return Boolean(key && key !== 'your-maptiler-api-key');
}

/**
 * Search places using MapTiler Geocoding API (India-scoped).
 * Returns array of { label, lat, lng, placeType } or [] on failure/missing key.
 */
export async function searchMapTilerGeocoding(query, limit = 5) {
  const clean = String(query || '').trim();
  if (!clean || clean.length < 2 || !isMapTilerKeyAvailable()) return [];

  const cacheKey = `${clean.toLowerCase()}_${limit}`;
  if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

  try {
    const key = getMapTilerKey();
    const url = `https://api.maptiler.com/geocoding/${encodeURIComponent(clean)}.json?key=${encodeURIComponent(key)}&country=in&limit=${limit}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return [];

    const data = await res.json();
    const results = (data?.features || [])
      .filter((f) => Array.isArray(f.center) && f.center.length === 2)
      .map((f) => ({
        label: f.place_name || f.text || clean,
        lng: f.center[0],
        lat: f.center[1],
        placeType: (f.place_type && f.place_type[0]) || 'place'
      }));

    geocodeCache.set(cacheKey, results);
    return results;
  } catch (err) {
    console.warn('[MapTiler Geocoding Notice]:', err?.message || err);
    return [];
  }
}

/**
 * Reverse geocode coordinates using MapTiler Geocoding API.
 */
export async function reverseGeocodeMapTiler(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isMapTilerKeyAvailable()) return null;

  const cacheKey = `rev_${lat.toFixed(4)}_${lng.toFixed(4)}`;
  if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey);

  try {
    const key = getMapTilerKey();
    const url = `https://api.maptiler.com/geocoding/${lng},${lat}.json?key=${encodeURIComponent(key)}&limit=1`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return null;

    const data = await res.json();
    const placeName = data?.features?.[0]?.place_name || null;
    if (placeName) geocodeCache.set(cacheKey, placeName);
    return placeName;
  } catch (err) {
    console.warn('[MapTiler Reverse Geocode Notice]:', err?.message || err);
    return null;
  }
}

/**
 * Compute travel route metadata via external navigation URL builder.
 * MapTiler itself does not host a free bundled turn-by-turn directions endpoint on standard free tiers;
 * returns explicit { distanceKm, etaMinutes, mode, source, externalUrl } without inventing fake road routes.
 */
export function buildNavigationOption({ fromLat, fromLng, toLat, toLng, mode = 'driving' }) {
  const safeMode = mode === 'walking' ? 'walking' : 'driving';
  const hasOrigin = Number.isFinite(fromLat) && Number.isFinite(fromLng);
  const originParam = hasOrigin ? `&origin=${fromLat},${fromLng}` : '';
  const externalUrl = `https://www.google.com/maps/dir/?api=1${originParam}&destination=${toLat},${toLng}&travelmode=${safeMode}`;

  let estimatedMinutes = null;
  let straightDistanceKm = null;

  if (hasOrigin && Number.isFinite(toLat) && Number.isFinite(toLng)) {
    const R = 6371;
    const dLat = ((toLat - fromLat) * Math.PI) / 180;
    const dLng = ((toLng - fromLng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((fromLat * Math.PI) / 180) *
        Math.cos((toLat * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    straightDistanceKm = R * c;
    // Approximate city speed (driving ~28 km/h, walking ~4.8 km/h) with 1.25x road factor
    const roadKm = straightDistanceKm * 1.25;
    const speedKmh = safeMode === 'walking' ? 4.8 : 28;
    estimatedMinutes = Math.max(1, Math.round((roadKm / speedKmh) * 60));
  }

  return {
    mode: safeMode,
    straightDistanceKm,
    estimatedMinutes,
    isEstimate: true,
    externalUrl
  };
}
