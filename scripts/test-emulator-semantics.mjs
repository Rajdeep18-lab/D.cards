/**
 * Isolated Firestore-Semantics Validation Suite for D.CARD Nationwide Architecture.
 *
 * NOTE: Official Firebase Firestore Emulator requires Java (JRE/JDK) + firebase-tools CLI,
 * which are not installed in this environment. This suite uses an isolated in-memory
 * Firestore query/batch simulator enforcing exact Firestore range (>=, <= \uf8ff),
 * orderBy, startAfter, limit, checkpoint/resume, retry, and rollback semantics.
 *
 * ZERO network calls. ZERO production Firestore connections or writes.
 */

import assert from 'node:assert/strict';
import {
  CANONICAL_INDIA_STATES_UTS,
  RAW_STATE_EXPLICIT_MAP,
  normalizeIndianState
} from '../src/utils/indiaStateNormalizer.js';
import {
  encodeGeohash,
  getGeohashPrefixesForBounds,
  buildDeterministicLocationId
} from '../src/utils/geohash.js';
import {
  MAX_PAGE_LIMIT,
  MAX_PREFIX_QUERY_LIMIT,
  MAX_GEOHASH_PREFIXES,
  computeBoundsForRadius,
  matchesTypeFilter,
  getNearbyBranches
} from '../api/banksService.js';
import {
  DEFAULT_BATCH_SIZE,
  prepareIdempotentQueue,
  runResumableBatchImport,
  selectRollbackCandidates
} from '../src/utils/batchWriterEngine.js';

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

/**
 * Isolated in-memory Firestore-like collection supporting:
 * - range queries (geohash >= start && geohash <= end)
 * - equality filter on branch_type
 * - orderBy('geohash', 'asc')
 * - startAfter cursor
 * - limit
 */
class MockFirestoreCollection {
  constructor(initialDocs = []) {
    this.docs = new Map();
    for (const d of initialDocs) {
      this.docs.set(d.id, { ...d });
    }
  }
  query({ start, end, type = 'All', limit = 50, startAfter = null }) {
    let rows = Array.from(this.docs.values());
    if (start !== undefined) rows = rows.filter((r) => r.geohash >= start);
    if (end !== undefined) rows = rows.filter((r) => r.geohash <= end);
    if (type && type !== 'All') {
      rows = rows.filter((r) => String(r.branch_type).toLowerCase() === String(type).toLowerCase());
    }
    rows.sort((a, b) => (a.geohash || '').localeCompare(b.geohash || ''));
    if (startAfter) {
      rows = rows.filter((r) => (r.geohash || '') > startAfter);
    }
    return rows.slice(0, limit);
  }
  deleteBatch(ids) {
    let removed = 0;
    for (const id of ids) {
      if (this.docs.delete(id)) removed++;
    }
    return removed;
  }
}

// Seed 12 isolated test records around Kharar/Mohali/Chandigarh spanning ALL 8 categories
const CATEGORIES = ['BRANCH', 'ATM', 'CRM', 'CDM', 'KIOSK', 'CSC', 'E_LOBBY', 'OTHER'];
const seedDocs = CATEGORIES.map((cat, idx) => {
  const lat = 30.735 + idx * 0.0025;
  const lng = 76.645 + idx * 0.0025;
  return {
    id: buildDeterministicLocationId({
      layer: cat === 'BRANCH' ? 'branches' : 'service-points',
      bankId: 'sbi',
      ifsc: cat === 'BRANCH' ? `SBIN000TEST` : null,
      sourceRow: `sim_${idx + 1}`
    }),
    bank_name: 'State Bank of India',
    branch_type: cat,
    state: idx % 2 === 0 ? 'Punjab' : 'PUNJAB',
    latitude: lat,
    longitude: lng,
    geohash: encodeGeohash(lat, lng, 6),
    sourceType: idx === 0 ? 'official' : 'directory',
    importBatchId: idx === 0 ? null : (idx < 6 ? 'pilot-sim-batch-1' : 'other-batch-99')
  };
});
// Add 4 more branches for multi-page cursor pagination
for (let i = 0; i < 4; i++) {
  const lat = 30.742 + i * 0.001;
  const lng = 76.652 + i * 0.001;
  seedDocs.push({
    id: `rbi_br_HDFC000T0${i}`,
    bank_name: 'HDFC Bank',
    branch_type: 'BRANCH',
    state: 'Punjab',
    latitude: lat,
    longitude: lng,
    geohash: encodeGeohash(lat, lng, 6),
    sourceType: 'directory',
    importBatchId: 'pilot-sim-batch-1'
  });
}

const mockCol = new MockFirestoreCollection(seedDocs);
const executor = async (q) => mockCol.query(q);

// 1. State normalization for ALL 36 States/UTs + all 42 raw labels
await test('State normalization resolves all 36 canonical States/UTs and all 42 raw labels', () => {
  assert.equal(CANONICAL_INDIA_STATES_UTS.length, 36);
  for (const state of CANONICAL_INDIA_STATES_UTS) {
    const res = normalizeIndianState(state);
    assert.equal(res.isAmbiguous, false, `Canonical state failed: ${state}`);
    assert.equal(res.canonicalState, state);
  }
  for (const [raw, expected] of Object.entries(RAW_STATE_EXPLICIT_MAP)) {
    const res = normalizeIndianState(raw);
    assert.equal(res.isAmbiguous, false, `Raw label failed: ${raw}`);
    assert.equal(res.canonicalState, expected);
  }
  assert.equal(normalizeIndianState('Not A Real State').isAmbiguous, true);
  assert.equal(normalizeIndianState('').isAmbiguous, true);
});

// 2. All 8 service-point categories remain strictly separate
await test('All 8 categories (BRANCH, ATM, CRM, CDM, KIOSK, CSC, E_LOBBY, OTHER) remain strictly isolated', async () => {
  for (const cat of CATEGORIES) {
    const res = await getNearbyBranches({
      lat: 30.74,
      lng: 76.65,
      radiusKm: 15,
      type: cat,
      queryExecutor: executor
    });
    assert.ok(res.data.length >= 1, `Expected >=1 doc for category ${cat}`);
    for (const d of res.data) {
      assert.equal(matchesTypeFilter(d, cat), true);
      assert.equal(d.branch_type, cat);
    }
  }
});

// 3. Geohash bounded queries & overlap deduplication
await test('Geohash bounded queries deduplicate across overlapping prefixes with zero duplicates', async () => {
  const res = await getNearbyBranches({
    lat: 30.74,
    lng: 76.65,
    radiusKm: 10,
    limit: 50,
    queryExecutor: executor
  });
  const ids = res.data.map((d) => d.id);
  const uniqueIds = new Set(ids);
  assert.equal(ids.length, uniqueIds.size);
  assert.equal(res.pagination.total, seedDocs.length);
  assert.ok(res.meta.geohashPrefixCount > 0 && res.meta.geohashPrefixCount <= MAX_GEOHASH_PREFIXES);
});

// 4. Multi-page cursor pagination — zero missing, zero repeated records
await test('Cursor pagination traverses all pages with zero missing and zero repeated records', async () => {
  const collected = [];
  let cursor = null;
  let pages = 0;
  do {
    const res = await getNearbyBranches({
      lat: 30.74,
      lng: 76.65,
      radiusKm: 15,
      limit: 3,
      cursor,
      queryExecutor: executor
    });
    pages++;
    assert.ok(res.data.length <= 3);
    collected.push(...res.data.map((d) => d.id));
    cursor = res.pagination.nextCursor;
    assert.ok(pages <= 10, 'Infinite pagination loop guard tripped');
  } while (cursor);

  assert.equal(pages, 4); // 12 docs / 3 per page
  assert.equal(collected.length, seedDocs.length);
  assert.equal(new Set(collected).size, seedDocs.length);
});

// 5. Query limits & invalid/empty location handling
await test('Query limits and invalid/empty location handling are strictly enforced', async () => {
  await assert.rejects(() => getNearbyBranches({ lat: NaN, lng: 76 }), /Invalid coordinates/);
  await assert.rejects(() => getNearbyBranches({ lat: 91, lng: 76 }), /Invalid coordinates/);
  await assert.rejects(() => getNearbyBranches({ lat: 30, lng: -181 }), /Invalid coordinates/);

  const farEmpty = await getNearbyBranches({
    lat: 8.5,
    lng: 77.0,
    radiusKm: 500,
    limit: 500,
    queryExecutor: executor
  });
  assert.equal(farEmpty.query.radiusKm, 50);
  assert.equal(farEmpty.pagination.limit, MAX_PAGE_LIMIT);
  assert.equal(farEmpty.data.length, 0);
  assert.equal(farEmpty.pagination.nextCursor, null);
});

// 6. Import batch checkpoint, retry, and strict rollback restricted to importBatchId
await test('Batch checkpoint, transient retry, resume, and strict importBatchId rollback work cleanly', async () => {
  const records = Array.from({ length: 6 }, (_, i) => ({
    docId: `rbi_br_TEST00${i}`,
    ifsc: `TEST00${i}`,
    sourceType: 'directory',
    importBatchId: 'pilot-sim-batch-1'
  }));
  const protectedOfficial = {
    docId: 'rbi_br_OFF001',
    ifsc: 'OFF001',
    sourceType: 'official',
    importBatchId: null
  };
  const { queue, officialProtectedSkipped } = prepareIdempotentQueue({
    records: [protectedOfficial, ...records],
    protectedOfficialIds: new Set(['rbi_br_OFF001']),
    protectedOfficialIfscs: new Set(['OFF001'])
  });
  assert.equal(officialProtectedSkipped, 1);
  assert.equal(queue.length, 6);

  let failOnce = true;
  let checkpoint = null;
  const run1 = await runResumableBatchImport({
    records: queue,
    importBatchId: 'pilot-sim-batch-1',
    batchSize: 3,
    maxRetries: 2,
    baseDelayMs: 5,
    onCheckpoint: (cp) => { checkpoint = cp; },
    commitFn: async (_batch, idx) => {
      if (idx === 1 && failOnce) {
        failOnce = false;
        throw new Error('Simulated transient Firestore error');
      }
    }
  });
  assert.equal(run1.completedBatches, 2);
  assert.equal(run1.retriesUsed, 1);
  assert.equal(run1.writtenCount, 6);
  assert.ok(checkpoint && checkpoint.completedBatches.length === 2);

  // Resume skips all already checkpointed batches
  const run2 = await runResumableBatchImport({
    records: queue,
    importBatchId: 'pilot-sim-batch-1',
    batchSize: 3,
    checkpointState: checkpoint,
    commitFn: async () => { throw new Error('Should not re-write completed batch'); }
  });
  assert.equal(run2.skippedCompletedBatches, 2);
  assert.equal(run2.writtenCount, 0);

  // Strict rollback: ONLY pilot-sim-batch-1 + sourceType === 'directory'
  const rollbackTargets = selectRollbackCandidates(
    Array.from(mockCol.docs.values()),
    'pilot-sim-batch-1'
  );
  assert.ok(rollbackTargets.length > 0);
  for (const t of rollbackTargets) {
    assert.equal(t.importBatchId, 'pilot-sim-batch-1');
    assert.equal(t.sourceType, 'directory');
  }
  const removed = mockCol.deleteBatch(rollbackTargets.map((t) => t.id));
  assert.equal(removed, rollbackTargets.length);
  // Official record & other-batch-99 MUST remain untouched
  assert.equal(mockCol.docs.has(seedDocs[0].id), true);
  assert.ok(Array.from(mockCol.docs.values()).some((d) => d.importBatchId === 'other-batch-99'));
});

// Sanity check constants
await test('Safety constants remain below Firestore operational caps', () => {
  assert.ok(DEFAULT_BATCH_SIZE < 500);
  assert.ok(MAX_PAGE_LIMIT <= 50);
  assert.ok(MAX_PREFIX_QUERY_LIMIT <= 100);
  assert.ok(MAX_GEOHASH_PREFIXES <= 25);
  const bounds = computeBoundsForRadius(30.74, 76.65, 10);
  assert.ok(getGeohashPrefixesForBounds(bounds.south, bounds.west, bounds.north, bounds.east, 4).length > 0);
});

console.log(`\nEmulator-Semantics Validation Summary: ${passed}/${passed + failed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
