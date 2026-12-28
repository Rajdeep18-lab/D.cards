/**
 * Automated Tests for D.CARD Geohash-Bounded API, State Normalization,
 * Deduplication, Cursor Pagination, Strict Limits & Backward Compatibility.
 *
 * Uses deterministic mocks only — ZERO production Firestore writes or imports.
 */

import assert from 'node:assert/strict';
import {
  MAX_PAGE_LIMIT,
  MAX_PREFIX_QUERY_LIMIT,
  MAX_GEOHASH_PREFIXES,
  sanitizePagination,
  selectGeohashPrecisionForRadius,
  computeBoundsForRadius,
  deduplicateBranchRecords,
  encodeCursor,
  decodeCursor,
  matchesStateFilter,
  matchesTypeFilter,
  queryFirestoreByGeohashBounds,
  getNearbyBranches,
  getBranches
} from '../api/banksService.js';
import { encodeGeohash } from '../src/utils/geohash.js';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL: ${name}\n  -> ${err.message}`);
  }
}

// 1. Geohash boundary calculations & precision selection
await test('selectGeohashPrecisionForRadius chooses bounded precision levels', () => {
  assert.equal(selectGeohashPrecisionForRadius(1), 5);
  assert.equal(selectGeohashPrecisionForRadius(3), 5);
  assert.equal(selectGeohashPrecisionForRadius(10), 4);
  assert.equal(selectGeohashPrecisionForRadius(25), 4);
  assert.equal(selectGeohashPrecisionForRadius(50), 3);
});

await test('computeBoundsForRadius returns clamped valid bounding box', () => {
  const b = computeBoundsForRadius(30.7463, 76.6469, 10);
  assert.ok(b.south < 30.7463 && b.north > 30.7463);
  assert.ok(b.west < 76.6469 && b.east > 76.6469);
  const pole = computeBoundsForRadius(89.9, 179.9, 50);
  assert.ok(pole.north <= 90 && pole.east <= 180);
});

// 2. Multi-prefix deduplication WITHOUT coordinate-only merging
await test('deduplicateBranchRecords removes duplicate IDs but keeps distinct IDs at same coords', () => {
  const input = [
    { id: 'rbi_br_SBIN0001', latitude: 30.7463, longitude: 76.6469, branch_type: 'BRANCH' },
    { id: 'rbi_br_SBIN0001', latitude: 30.7463, longitude: 76.6469, branch_type: 'BRANCH' }, // duplicate prefix hit
    { id: 'rbi_sp_sbi_101', latitude: 30.7463, longitude: 76.6469, branch_type: 'ATM' } // distinct service point at same coords
  ];
  const deduped = deduplicateBranchRecords(input);
  assert.equal(deduped.length, 2);
  assert.deepEqual(deduped.map((d) => d.id), ['rbi_br_SBIN0001', 'rbi_sp_sbi_101']);
});

// 3. Cursor encoding/decoding & malformed cursor safety
await test('encodeCursor and decodeCursor round-trip cleanly and reject garbage', () => {
  const payload = { id: 'rbi_br_HDFC0001', distanceKm: 1.42, geohash: 'ttnj5g' };
  const token = encodeCursor(payload);
  assert.equal(typeof token, 'string');
  assert.deepEqual(decodeCursor(token), payload);
  assert.equal(decodeCursor('not-valid-base64!!!'), null);
  assert.equal(decodeCursor(null), null);
});

// 4. State normalization integration
await test('matchesStateFilter normalizes uppercase and ampersand variants without guessing', () => {
  assert.equal(matchesStateFilter('MAHARASHTRA', 'Maharashtra'), true);
  assert.equal(matchesStateFilter('Jammu & Kashmir', 'Jammu and Kashmir'), true);
  assert.equal(matchesStateFilter('Andaman & Nicobar', 'Andaman and Nicobar Islands'), true);
  assert.equal(matchesStateFilter('Punjab', 'Haryana'), false);
  // Ambiguous label does not silently match unrelated state
  assert.equal(matchesStateFilter('Unknownland', 'Maharashtra'), false);
  assert.equal(matchesStateFilter('Unknownland', 'unknownland'), true);
});

// 5. Strict service-point category isolation
await test('matchesTypeFilter keeps Branch, ATM, CRM, CDM, Kiosk, CSC strictly separate', () => {
  const crm = { branch_type: 'CRM' };
  const cdm = { branch_type: 'CDM' };
  const atm = { branch_type: 'ATM' };
  const kiosk = { branch_type: 'KIOSK' };
  const csc = { branch_type: 'CSC' };
  const branch = { branch_type: 'BRANCH' };

  assert.equal(matchesTypeFilter(crm, 'ATM'), false);
  assert.equal(matchesTypeFilter(cdm, 'ATM'), false);
  assert.equal(matchesTypeFilter(kiosk, 'ATM'), false);
  assert.equal(matchesTypeFilter(csc, 'ATM'), false);
  assert.equal(matchesTypeFilter(branch, 'ATM'), false);
  assert.equal(matchesTypeFilter(atm, 'ATM'), true);
  assert.equal(matchesTypeFilter(crm, 'CRM'), true);
  assert.equal(matchesTypeFilter(crm, 'All'), true);
});

// 6. Strict query limits
await test('sanitizePagination and queryFirestoreByGeohashBounds enforce hard limits', async () => {
  assert.equal(sanitizePagination(1, 500).limit, MAX_PAGE_LIMIT);
  assert.equal(sanitizePagination(-5, -1).page, 1);
  assert.equal(sanitizePagination(-5, -1).limit, 20);

  const calls = [];
  const res = await queryFirestoreByGeohashBounds({
    bounds: computeBoundsForRadius(28.6139, 77.2090, 50),
    precision: 4,
    perPrefixLimit: 999,
    queryExecutor: async (params) => {
      calls.push(params);
      return [];
    }
  });
  assert.ok(calls.length > 0 && calls.length <= MAX_GEOHASH_PREFIXES);
  for (const c of calls) {
    assert.equal(c.limit, MAX_PREFIX_QUERY_LIMIT);
    assert.equal(c.end, `${c.prefix}\uf8ff`);
  }
  assert.ok(res.prefixesQueried.length <= MAX_GEOHASH_PREFIXES);
});

// 7. Mock geohash multi-prefix dedup + cursor pagination traversal
await test('getNearbyBranches deduplicates overlapping prefixes and paginates via cursor', async () => {
  const baseLat = 30.7463;
  const baseLng = 76.6469;
  const mockDocs = [
    { id: 'mock_1', bank_name: 'State Bank of India', branch_type: 'BRANCH', state: 'Punjab', latitude: baseLat + 0.001, longitude: baseLng, geohash: encodeGeohash(baseLat + 0.001, baseLng, 6) },
    { id: 'mock_2', bank_name: 'HDFC Bank', branch_type: 'ATM', state: 'PUNJAB', latitude: baseLat + 0.002, longitude: baseLng, geohash: encodeGeohash(baseLat + 0.002, baseLng, 6) },
    { id: 'mock_3', bank_name: 'Axis Bank', branch_type: 'CRM', state: 'Punjab', latitude: baseLat + 0.003, longitude: baseLng, geohash: encodeGeohash(baseLat + 0.003, baseLng, 6) }
  ];

  // Return ALL mockDocs on every overlapping prefix to prove deduplication works
  const mockExecutor = async () => [...mockDocs];

  const page1 = await getNearbyBranches({
    lat: baseLat,
    lng: baseLng,
    radiusKm: 10,
    state: 'punjab',
    limit: 2,
    queryExecutor: mockExecutor
  });

  assert.equal(page1.success, true);
  assert.equal(page1.pagination.total, 3);
  assert.equal(page1.data.length, 2);
  assert.equal(page1.pagination.hasNext, true);
  assert.ok(page1.pagination.nextCursor);
  assert.equal(page1.meta.dataSource, 'mock_geohash_query');
  assert.equal(page1.query.state, 'Punjab');
  assert.ok(page1.meta.geohashPrefixCount > 0);

  const page2 = await getNearbyBranches({
    lat: baseLat,
    lng: baseLng,
    radiusKm: 10,
    state: 'Punjab',
    limit: 2,
    cursor: page1.pagination.nextCursor,
    queryExecutor: mockExecutor
  });

  assert.equal(page2.data.length, 1);
  assert.equal(page2.data[0].id, 'mock_3');
  assert.equal(page2.pagination.hasNext, false);
  assert.equal(page2.pagination.nextCursor, null);
});

// 8. Empty & invalid coordinates handling
await test('getNearbyBranches rejects invalid coordinates and caps radius at 50 km', async () => {
  await assert.rejects(() => getNearbyBranches({ lat: 999, lng: 76 }), /Invalid coordinates/);
  await assert.rejects(() => getNearbyBranches({ lat: 'abc', lng: 76 }), /Invalid coordinates/);
  await assert.rejects(() => getNearbyBranches({ lat: 30, lng: -200 }), /Invalid coordinates/);

  const emptyRes = await getNearbyBranches({
    lat: 10.0,
    lng: 76.0,
    radiusKm: 200,
    queryExecutor: async () => []
  });
  assert.equal(emptyRes.query.radiusKm, 50);
  assert.equal(emptyRes.data.length, 0);
  assert.equal(emptyRes.pagination.total, 0);
});

// 9. API backward compatibility (getBranches & getNearbyBranches shape)
await test('getBranches preserves backward-compatible response shape and adds nextCursor', async () => {
  const res = await getBranches({ state: 'PUNJAB', limit: 2 });
  assert.equal(res.success, true);
  assert.ok(Array.isArray(res.data));
  assert.equal(typeof res.pagination.page, 'number');
  assert.equal(typeof res.pagination.limit, 'number');
  assert.equal(typeof res.pagination.total, 'number');
  assert.equal(typeof res.pagination.totalPages, 'number');
  assert.equal(typeof res.pagination.hasNext, 'boolean');
  assert.equal(typeof res.pagination.hasPrev, 'boolean');
  assert.ok('nextCursor' in res.pagination);
  assert.equal(res.meta.normalizedState, 'Punjab');
});

console.log(`\nGeohash API Test Summary: ${passed}/${passed + failed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
