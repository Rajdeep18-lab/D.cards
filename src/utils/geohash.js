/**
 * Zero-dependency Geohash encoder & viewport query helper for scalable
 * Firestore range queries across 339k+ India-wide banking locations.
 */

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function encodeGeohash(lat, lng, precision = 6) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let latMin = -90.0;
  let latMax = 90.0;
  let lngMin = -180.0;
  let lngMax = 180.0;
  let hash = '';
  let bit = 0;
  let ch = 0;
  let even = true;

  while (hash.length < precision) {
    if (even) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch |= 1 << (4 - bit);
        lngMin = mid;
      } else {
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch |= 1 << (4 - bit);
        latMin = mid;
      } else {
        latMax = mid;
      }
    }
    even = !even;
    if (bit < 4) {
      bit++;
    } else {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return hash;
}

/**
 * Generates unique geohash prefixes covering a map viewport bounding box.
 * Suitable for Firestore `where('geohash', '>=', p).where('geohash', '<=', p + '\uf8ff')` queries.
 */
export function getGeohashPrefixesForBounds(south, west, north, east, precision = 4) {
  if (![south, west, north, east].every(Number.isFinite)) return [];
  const stepsLat = 4;
  const stepsLng = 4;
  const prefixes = new Set();

  for (let i = 0; i <= stepsLat; i++) {
    const lat = south + ((north - south) * i) / stepsLat;
    for (let j = 0; j <= stepsLng; j++) {
      const lng = west + ((east - west) * j) / stepsLng;
      const gh = encodeGeohash(lat, lng, precision);
      if (gh) prefixes.add(gh);
    }
  }
  return Array.from(prefixes).sort();
}

/**
 * Deterministic Firestore document ID generator for idempotent imports.
 * Never collides across branches vs standalone service points.
 */
export function buildDeterministicLocationId({ layer, bankId, ifsc, sourceRow }) {
  const cleanBank = String(bankId || 'unk').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (layer === 'branches' && ifsc) {
    return `rbi_br_${String(ifsc).trim().toUpperCase()}`;
  }
  if (layer === 'service-points') {
    return `rbi_sp_${cleanBank}_${String(sourceRow || '0').replace(/[^a-z0-9]/gi, '')}`;
  }
  return `rbi_br_${cleanBank}_${String(sourceRow || '0').replace(/[^a-z0-9]/gi, '')}`;
}
