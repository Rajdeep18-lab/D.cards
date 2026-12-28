/**
 * D.CARD Server-side Bank & Branch Data Service
 * 
 * Provides server-side data querying, validation, filtering, distance calculation,
 * pagination, rate limiting, and caching for /api/banks and /api/banks/nearby.
 * 
 * Database: Firebase Firestore (collection: "bank_branches")
 * Fallback: Verified local dataset during migration phase
 */

import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  query as fsQuery,
  where as fsWhere,
  orderBy as fsOrderBy,
  limit as fsLimit,
  startAfter as fsStartAfter
} from 'firebase/firestore';
import { BANK_BRANCHES } from '../src/data/bankBranchesData.js';
import { encodeGeohash, getGeohashPrefixesForBounds } from '../src/utils/geohash.js';
import { normalizeIndianState } from '../src/utils/indiaStateNormalizer.js';

export const MAX_PAGE_LIMIT = 50;
export const MAX_PREFIX_QUERY_LIMIT = 100;
export const MAX_GEOHASH_PREFIXES = 25;

// Firebase Client initialization for serverless execution
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || "AIzaSyDkj6E9tWCOdzwTXffN1jo13G75liEHt-c",
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || "d-card-71933.firebaseapp.com",
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || "d-card-71933",
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || "d-card-71933.firebasestorage.app",
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "672659614467",
  appId: process.env.VITE_FIREBASE_APP_ID || "1:672659614467:web:1cf5f786d03118a27bd736"
};

let db = null;
try {
  const app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];
  db = getFirestore(app);
} catch (err) {
  console.warn('[BankService] Firestore initialization warning:', err.message);
}

// -------------------------------------------------------------
// Rate Limiting (Lightweight in-memory IP tracker)
// -------------------------------------------------------------
export { checkRateLimit } from './rateLimiter.js';

// -------------------------------------------------------------
// Lightweight In-Memory Response Caching
// -------------------------------------------------------------
const cacheStore = new Map();
const DEFAULT_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

function getCached(key) {
  const item = cacheStore.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    cacheStore.delete(key);
    return null;
  }
  return item.data;
}

function setCached(key, data, ttlMs = DEFAULT_CACHE_TTL_MS) {
  cacheStore.set(key, {
    data,
    expiresAt: Date.now() + ttlMs
  });
}

// -------------------------------------------------------------
// Haversine Distance Calculation (Server-side)
// -------------------------------------------------------------
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return 0;
  const R = 6371; // Earth's mean radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// -------------------------------------------------------------
// Database Loader with Migration Fallback
// -------------------------------------------------------------
let cachedAllRecords = null;
let lastAllFetch = 0;
const DB_RECORDS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function fetchAllVerifiedRecords() {
  const now = Date.now();
  if (cachedAllRecords && (now - lastAllFetch < DB_RECORDS_CACHE_TTL)) {
    return cachedAllRecords;
  }

  // Attempt to load from Firestore collection "bank_branches" with a 1500ms timeout
  if (db) {
    try {
      const getDocsPromise = getDocs(collection(db, 'bank_branches'));
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Firestore timeout')), 1500)
      );
      const snap = await Promise.race([getDocsPromise, timeoutPromise]);
      if (snap && !snap.empty) {
        const firestoreList = snap.docs.map(docSnap => ({
          ...docSnap.data(),
          id: docSnap.id
        }));

        if (firestoreList.length > 0) {
          cachedAllRecords = firestoreList;
          lastAllFetch = now;
          return firestoreList;
        }
      }
    } catch (err) {
      // Graceful fallback during migration, offline, or timeout
      console.warn('[BankService] Using verified local baseline dataset:', err.message);
    }
  }

  // MIGRATION FALLBACK — REMOVE AFTER API STABILITY VERIFICATION
  cachedAllRecords = BANK_BRANCHES;
  lastAllFetch = now;
  return BANK_BRANCHES;
}

// -------------------------------------------------------------
// Parameter Validation & Normalization
// -------------------------------------------------------------
export function normalizeBankName(name) {
  const s = String(name || '').toLowerCase().trim();
  if (s.includes('state bank') || s === 'sbi') return 'State Bank of India';
  if (s.includes('hdfc')) return 'HDFC Bank';
  if (s.includes('icici')) return 'ICICI Bank';
  if (s.includes('axis')) return 'Axis Bank';
  if (s.includes('kotak')) return 'Kotak Mahindra Bank';
  if (s.includes('indusind')) return 'IndusInd Bank';
  if (s.includes('federal')) return 'Federal Bank';
  if (s.includes('idfc')) return 'IDFC FIRST Bank';
  if (s.includes('punjab national') || s.includes('pnb')) return 'Punjab National Bank';
  if (s.includes('baroda') || s === 'bob') return 'Bank of Baroda';
  if (s.includes('canara')) return 'Canara Bank';
  if (s.includes('union bank')) return 'Union Bank of India';
  if (s.includes('central bank')) return 'Central Bank of India';
  if (s === 'boi' || (s.includes('bank of india') && !s.includes('central') && !s.includes('state') && !s.includes('union'))) return 'Bank of India';
  if (s.includes('indian bank') && !s.includes('overseas')) return 'Indian Bank';
  if (s.includes('uco')) return 'UCO Bank';
  if (s.includes('punjab & sind') || s.includes('punjab and sind') || s === 'psb') return 'Punjab & Sind Bank';
  if (s.includes('yes bank')) return 'Yes Bank';
  if (s.includes('au small') || s.includes('au bank')) return 'AU Small Finance Bank';
  if (s.includes('rbl')) return 'RBL Bank';
  if (s.includes('idbi')) return 'IDBI Bank';
  return name;
}

/**
 * Checks if two bank names refer to the same bank without false-positive substring merges
 */
export function isSameBank(bankA, bankB) {
  if (!bankA || !bankB) return false;
  const normA = normalizeBankName(bankA).toLowerCase().trim();
  const normB = normalizeBankName(bankB).toLowerCase().trim();
  if (normA === normB) return true;
  
  const indiaBanks = ['state bank of india', 'bank of india', 'central bank of india', 'union bank of india', 'indian bank'];
  if (indiaBanks.includes(normA) || indiaBanks.includes(normB)) {
    return normA === normB;
  }
  
  return normA.includes(normB) || normB.includes(normA);
}

export function sanitizePagination(queryPage, queryLimit) {
  let page = parseInt(queryPage, 10);
  if (isNaN(page) || page < 1) page = 1;

  let limit = parseInt(queryLimit, 10);
  if (isNaN(limit) || limit < 1) limit = 20;
  if (limit > MAX_PAGE_LIMIT) limit = MAX_PAGE_LIMIT; // Strict upper bound: never allow client limit > 50

  return { page, limit };
}

// -------------------------------------------------------------
// Geohash Bounds, Deduplication, State Normalization & Cursors
// -------------------------------------------------------------
export function selectGeohashPrecisionForRadius(radiusKm) {
  if (radiusKm <= 3) return 5;
  if (radiusKm <= 25) return 4;
  return 3;
}

export function computeBoundsForRadius(lat, lng, radiusKm) {
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(0.01, Math.cos((lat * Math.PI) / 180));
  const lngDelta = radiusKm / (111.32 * cosLat);
  return {
    south: Math.max(-90, lat - latDelta),
    north: Math.min(90, lat + latDelta),
    west: Math.max(-180, lng - lngDelta),
    east: Math.min(180, lng + lngDelta)
  };
}

/**
 * Deduplicates records returned from overlapping geohash prefix queries.
 * Uses stable document ID (`id` / `branchId`) — never merges records by rounded coordinates.
 */
export function deduplicateBranchRecords(records) {
  const seen = new Set();
  const unique = [];
  for (const rec of records) {
    if (!rec) continue;
    const stableKey = rec.id || rec.branchId;
    if (stableKey) {
      if (seen.has(stableKey)) continue;
      seen.add(stableKey);
    }
    unique.push(rec);
  }
  return unique;
}

export function encodeCursor(payload) {
  if (!payload || typeof payload !== 'object') return null;
  try {
    return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  } catch {
    return null;
  }
}

export function decodeCursor(cursorStr) {
  if (!cursorStr || typeof cursorStr !== 'string') return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursorStr, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Matches state filter using canonical India State/UT normalizer.
 * Never silently guesses ambiguous state labels.
 */
export function matchesStateFilter(recordState, filterState) {
  if (!filterState) return true;
  const normFilter = normalizeIndianState(filterState);
  const normRecord = normalizeIndianState(recordState);
  if (!normFilter.isAmbiguous && !normRecord.isAmbiguous) {
    return normFilter.canonicalState === normRecord.canonicalState;
  }
  // Exact case-insensitive fallback without guessing
  return String(recordState || '').trim().toLowerCase() === String(filterState).trim().toLowerCase();
}

/**
 * Strict category filter keeping Branch, ATM, CRM, CDM, Kiosk, CSC, E-lobby, Other separate.
 * Never classifies every service point as an ATM.
 */
export function matchesTypeFilter(record, rawType) {
  if (!rawType || rawType === 'All') return true;
  const target = String(rawType).trim().toLowerCase();
  const recType = String(record?.branch_type || record?.type || '').trim().toLowerCase();
  return recType === target;
}

/**
 * Runs bounded geohash prefix queries against Firestore (or an injected mock executor).
 * Never performs unbounded collection scans.
 */
export async function queryFirestoreByGeohashBounds({
  bounds,
  precision = 4,
  type = 'All',
  perPrefixLimit = 50,
  startAfterValue = null,
  queryExecutor = null
}) {
  const safeLimit = Math.max(1, Math.min(Number(perPrefixLimit) || 50, MAX_PREFIX_QUERY_LIMIT));
  const rawPrefixes = getGeohashPrefixesForBounds(
    bounds.south,
    bounds.west,
    bounds.north,
    bounds.east,
    precision
  );
  const prefixes = rawPrefixes.slice(0, MAX_GEOHASH_PREFIXES);

  if (typeof queryExecutor === 'function') {
    const collected = [];
    for (const prefix of prefixes) {
      const docs = await queryExecutor({
        prefix,
        start: prefix,
        end: `${prefix}\uf8ff`,
        type,
        limit: safeLimit,
        startAfter: startAfterValue
      });
      if (Array.isArray(docs)) {
        collected.push(...docs);
      }
    }
    return {
      records: deduplicateBranchRecords(collected),
      prefixesQueried: prefixes,
      truncatedPrefixes: rawPrefixes.length > MAX_GEOHASH_PREFIXES
    };
  }

  if (!db) {
    return { records: [], prefixesQueried: prefixes, truncatedPrefixes: rawPrefixes.length > MAX_GEOHASH_PREFIXES };
  }

  const colRef = collection(db, 'bank_branches');
  const collected = [];

  for (const prefix of prefixes) {
    const constraints = [
      fsWhere('geohash', '>=', prefix),
      fsWhere('geohash', '<=', `${prefix}\uf8ff`)
    ];
    if (type && type !== 'All') {
      constraints.push(fsWhere('branch_type', '==', type));
    }
    constraints.push(fsOrderBy('geohash', 'asc'));
    if (startAfterValue) {
      constraints.push(fsStartAfter(startAfterValue));
    }
    constraints.push(fsLimit(safeLimit));

    const q = fsQuery(colRef, ...constraints);
    const snap = await getDocs(q);
    if (snap && !snap.empty) {
      for (const docSnap of snap.docs) {
        collected.push({ ...docSnap.data(), id: docSnap.id });
      }
    }
  }

  return {
    records: deduplicateBranchRecords(collected),
    prefixesQueried: prefixes,
    truncatedPrefixes: rawPrefixes.length > MAX_GEOHASH_PREFIXES
  };
}

// -------------------------------------------------------------
// 1. GET /api/banks — Filtered & Paginated Branch Directory
// -------------------------------------------------------------
export async function getBranches({
  bank,
  city,
  state,
  pincode,
  type = 'All',
  page = 1,
  limit = 20,
  cursor = null
} = {}) {
  const { page: safePage, limit: safeLimit } = sanitizePagination(page, limit);
  const decodedCursor = decodeCursor(cursor);
  const stateNorm = state ? normalizeIndianState(state) : null;
  const cacheKey = `branches_${bank || ''}_${city || ''}_${state || ''}_${pincode || ''}_${type}_${safePage}_${safeLimit}_${cursor || ''}`;
  
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const allRecords = await fetchAllVerifiedRecords();
  let filtered = allRecords;

  // Filter: Bank (Resilient matching with normalization)
  if (bank && bank !== 'All Banks') {
    filtered = filtered.filter(b => b.bank_name && isSameBank(bank, b.bank_name));
  }

  // Filter: City
  if (city) {
    const qCity = String(city).toLowerCase().trim();
    filtered = filtered.filter(b => 
      b.city && b.city.toLowerCase().includes(qCity)
    );
  }

  // Filter: State (canonical India State/UT normalization without guessing)
  if (state) {
    filtered = filtered.filter(b => matchesStateFilter(b.state, state));
  }

  // Filter: PIN Code
  if (pincode) {
    const qPin = String(pincode).trim();
    filtered = filtered.filter(b => b.pincode === qPin);
  }

  // Filter: Type (strictly preserves separate service-point categories)
  if (type && type !== 'All') {
    filtered = filtered.filter(b => matchesTypeFilter(b, type));
  }

  const total = filtered.length;
  const totalPages = Math.ceil(total / safeLimit) || 1;
  let offset = (safePage - 1) * safeLimit;
  if (decodedCursor && typeof decodedCursor.id === 'string') {
    const cursorIdx = filtered.findIndex((b) => String(b.id) === decodedCursor.id);
    if (cursorIdx >= 0) {
      offset = cursorIdx + 1;
    }
  }
  const paginatedData = filtered.slice(offset, offset + safeLimit);
  const hasNext = offset + safeLimit < total;
  const lastItem = paginatedData[paginatedData.length - 1];
  const nextCursor = hasNext && lastItem ? encodeCursor({ id: String(lastItem.id) }) : null;

  const response = {
    success: true,
    data: paginatedData,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasNext,
      hasPrev: offset > 0,
      nextCursor
    },
    meta: {
      dataSource: db ? 'firebase_firestore_or_verified_baseline' : 'verified_baseline',
      normalizedState: stateNorm ? stateNorm.canonicalState : null,
      timestamp: new Date().toISOString()
    }
  };

  setCached(cacheKey, response);
  return response;
}

// -------------------------------------------------------------
// 2. GET /api/banks/nearby — Geohash-Bounded & Nearest-First Geo Query
// -------------------------------------------------------------
export async function getNearbyBranches({
  lat,
  lng,
  radiusKm = 10,
  bank = 'All Banks',
  state = null,
  type = 'All',
  page = 1,
  limit = 50,
  cursor = null,
  queryExecutor = null
} = {}) {
  // Validate coordinates
  const latitude = parseFloat(lat);
  const longitude = parseFloat(lng);

  if (isNaN(latitude) || isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new Error('Invalid coordinates: "lat" must be between -90 and 90, "lng" between -180 and 180.');
  }

  // Validate radius
  let radius = parseFloat(radiusKm);
  if (isNaN(radius) || radius <= 0) {
    radius = 10;
  }
  if (radius > 50) {
    radius = 50; // Cap to maximum 50 km
  }

  const { page: safePage, limit: safeLimit } = sanitizePagination(page, limit);
  const decodedCursor = decodeCursor(cursor);
  const stateNorm = state ? normalizeIndianState(state) : null;
  const cacheKey = `nearby_${latitude.toFixed(3)}_${longitude.toFixed(3)}_${radius}_${bank}_${state || ''}_${type}_${safePage}_${safeLimit}_${cursor || ''}`;

  if (!queryExecutor) {
    const cached = getCached(cacheKey);
    if (cached) return cached;
  }

  const bounds = computeBoundsForRadius(latitude, longitude, radius);
  const precision = selectGeohashPrecisionForRadius(radius);
  let candidateRecords = [];
  let prefixesQueried = [];
  let dataSource = 'verified_baseline_fallback';

  // Try bounded geohash query first (never full collection scan)
  if (queryExecutor || db) {
    try {
      const geoRes = await queryFirestoreByGeohashBounds({
        bounds,
        precision,
        type,
        perPrefixLimit: Math.min(MAX_PREFIX_QUERY_LIMIT, Math.max(safeLimit * 2, 50)),
        startAfterValue: decodedCursor?.geohash || null,
        queryExecutor
      });
      prefixesQueried = geoRes.prefixesQueried;
      if (geoRes.records.length > 0) {
        candidateRecords = geoRes.records;
        dataSource = queryExecutor ? 'mock_geohash_query' : 'firestore_geohash_query';
      }
    } catch (err) {
      console.warn('[BankService] Bounded geohash query unavailable, using local fallback:', err.message);
    }
  }

  // Graceful fallback to verified 297 official baseline records when Firestore is empty/offline
  if (candidateRecords.length === 0 && !queryExecutor) {
    candidateRecords = deduplicateBranchRecords(
      BANK_BRANCHES.map((b) => ({
        ...b,
        geohash: b.geohash || encodeGeohash(b.latitude, b.longitude, 6)
      }))
    );
  }

  const matched = [];
  const qBank = bank && bank !== 'All Banks' ? String(bank).toLowerCase().trim() : null;

  for (const branch of candidateRecords) {
    if (branch.latitude === undefined || branch.longitude === undefined) continue;

    // Bank check
    if (qBank && !isSameBank(qBank, branch.bank_name)) {
      continue;
    }

    // State check (canonical normalization)
    if (state && !matchesStateFilter(branch.state, state)) {
      continue;
    }

    // Strict category check (preserves Branch, ATM, CRM, CDM, Kiosk, CSC separately)
    if (!matchesTypeFilter(branch, type)) {
      continue;
    }

    // Distance calculation
    const distanceKm = calculateDistanceKm(latitude, longitude, branch.latitude, branch.longitude);

    if (distanceKm <= radius) {
      matched.push({
        ...branch,
        distanceKm: parseFloat(distanceKm.toFixed(2)),
        distanceFormatted: distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m away` : `${distanceKm.toFixed(1)} km away`,
        googleMapsUrl: `https://www.google.com/maps?q=${branch.latitude},${branch.longitude}`,
        directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${branch.latitude},${branch.longitude}`
      });
    }
  }

  // Strict Nearest-First Sorting (stable tie-breaker by id)
  matched.sort((a, b) => {
    if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  const total = matched.length;
  const totalPages = Math.ceil(total / safeLimit) || 1;
  let offset = (safePage - 1) * safeLimit;
  if (decodedCursor && typeof decodedCursor.id === 'string') {
    const idx = matched.findIndex((b) => String(b.id) === decodedCursor.id);
    if (idx >= 0) {
      offset = idx + 1;
    }
  }
  const paginatedData = matched.slice(offset, offset + safeLimit);
  const hasNext = offset + safeLimit < total;
  const lastItem = paginatedData[paginatedData.length - 1];
  const nextCursor = hasNext && lastItem
    ? encodeCursor({
        id: String(lastItem.id),
        distanceKm: lastItem.distanceKm,
        geohash: lastItem.geohash || encodeGeohash(lastItem.latitude, lastItem.longitude, 6)
      })
    : null;

  const response = {
    success: true,
    data: paginatedData,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasNext,
      hasPrev: offset > 0,
      nextCursor
    },
    query: {
      latitude,
      longitude,
      radiusKm: radius,
      bank: bank || 'All Banks',
      state: stateNorm ? (stateNorm.canonicalState || state) : null,
      type: type || 'All'
    },
    meta: {
      dataSource,
      geohashPrecision: precision,
      geohashPrefixCount: prefixesQueried.length,
      timestamp: new Date().toISOString()
    }
  };

  if (!queryExecutor) {
    setCached(cacheKey, response);
  }
  return response;
}

// -------------------------------------------------------------
// 3. GET /api/banks/:id — Branch Details by ID
// -------------------------------------------------------------
export async function getBranchById(id) {
  if (!id || typeof id !== 'string') {
    throw new Error('Branch ID is required.');
  }

  const cleanId = String(id).trim().toLowerCase();
  const cacheKey = `branch_id_${cleanId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const allRecords = await fetchAllVerifiedRecords();
  const found = allRecords.find(b => String(b.id).trim().toLowerCase() === cleanId);

  if (!found) {
    return null;
  }

  const result = {
    success: true,
    data: found
  };

  setCached(cacheKey, result);
  return result;
}

// -------------------------------------------------------------
// 4. GET /api/banks/meta — Metadata (Banks list, Cities, Counts)
// -------------------------------------------------------------
export async function getBankMetadata() {
  const cacheKey = 'banks_metadata';
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const allRecords = await fetchAllVerifiedRecords();
  const bankSet = new Set();
  const citySet = new Set();
  const stateSet = new Set();
  let branchCount = 0;
  let atmCount = 0;

  for (const b of allRecords) {
    if (b.bank_name) bankSet.add(b.bank_name.trim());
    if (b.city) citySet.add(b.city.trim());
    if (b.state) stateSet.add(b.state.trim());
    if (b.branch_type === 'ATM') {
      atmCount++;
    } else {
      branchCount++;
    }
  }

  const meta = {
    success: true,
    totalRecords: allRecords.length,
    branchCount,
    atmCount,
    uniqueBanks: Array.from(bankSet).sort(),
    uniqueCities: Array.from(citySet).sort(),
    uniqueStates: Array.from(stateSet).sort()
  };

  setCached(cacheKey, meta, 10 * 60 * 1000); // 10 minutes cache
  return meta;
}
