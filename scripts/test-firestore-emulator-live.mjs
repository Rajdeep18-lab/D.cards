/**
 * LIVE FIRESTORE EMULATOR INTEGRATION TEST SUITE
 *
 * STRICT SAFETY GUARD:
 * - Refuses to execute unless target is strictly 127.0.0.1:8080
 * - Project ID is hardcoded strictly to: demo-dcard-local
 * - ZERO production Firebase connections, credentials, writes, or imports
 */

import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  query,
  where,
  orderBy,
  limit as fsLimit,
  startAfter as fsStartAfter,
  getDocs
} from 'firebase/firestore';
import {
  encodeGeohash,
  buildDeterministicLocationId
} from '../src/utils/geohash.js';
import {
  CANONICAL_INDIA_STATES_UTS,
  RAW_STATE_EXPLICIT_MAP,
  normalizeIndianState
} from '../src/utils/indiaStateNormalizer.js';
import {
  chunkRecords,
  prepareIdempotentQueue,
  runResumableBatchImport,
  selectRollbackCandidates
} from '../src/utils/batchWriterEngine.js';
import {
  getNearbyBranches,
  matchesTypeFilter
} from '../api/banksService.js';

const EMU_HOST = '127.0.0.1';
const EMU_PORT = 8080;
const PROJECT_ID = 'demo-dcard-local';
const REST_BASE = `http://${EMU_HOST}:${EMU_PORT}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const TEST_BATCH_ID = 'emu-test-batch-1';
const OTHER_BATCH_ID = 'emu-other-batch-99';

// HARD SAFETY ASSERTIONS BEFORE ANY NETWORK CALL
if (!REST_BASE.startsWith('http://127.0.0.1:8080/v1/projects/demo-dcard-local/')) {
  throw new Error('SAFETY ABORT: Non-emulator URL detected!');
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) fields[k] = { nullValue: null };
    else if (typeof v === 'string') fields[k] = { stringValue: v };
    else if (typeof v === 'boolean') fields[k] = { booleanValue: v };
    else if (typeof v === 'number') {
      fields[k] = Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    } else if (Array.isArray(v)) {
      fields[k] = {
        arrayValue: {
          values: v.map((item) => ({ stringValue: String(item) }))
        }
      };
    }
  }
  return fields;
}

async function emuWriteDoc(colName, docId, data) {
  const url = `${REST_BASE}/${colName}/${encodeURIComponent(docId)}`;
  assert.ok(url.startsWith('http://127.0.0.1:8080/v1/projects/demo-dcard-local/'));
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer owner'
    },
    body: JSON.stringify({ fields: toFirestoreFields(data) })
  });
  if (!res.ok) {
    throw new Error(`Emulator write failed (${res.status}): ${await res.text()}`);
  }
}

async function emuDeleteDoc(colName, docId) {
  const url = `${REST_BASE}/${colName}/${encodeURIComponent(docId)}`;
  assert.ok(url.startsWith('http://127.0.0.1:8080/v1/projects/demo-dcard-local/'));
  await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: 'Bearer owner' }
  });
}

let passed = 0;
let failed = 0;
const results = [];

async function test(name, fn) {
  try {
    await fn();
    passed++;
    results.push({ status: 'PASS', name });
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    results.push({ status: 'FAIL', name, error: err.message });
    console.error(`FAIL: ${name}\n  -> ${err.message}`);
  }
}

// Initialize isolated Firebase Web SDK pointing ONLY to 127.0.0.1:8080
const app = initializeApp(
  { apiKey: 'demo-local-key', projectId: PROJECT_ID, authDomain: `${PROJECT_ID}.firebaseapp.com` },
  `emu-app-${Date.now()}`
);
const db = getFirestore(app);
connectFirestoreEmulator(db, EMU_HOST, EMU_PORT);

const CATEGORIES = ['BRANCH', 'ATM', 'CRM', 'CDM', 'KIOSK', 'CSC', 'E_LOBBY', 'OTHER'];
const seededIds = [];
const officialDocId = 'official_sbi_test_001';
const otherBatchDocId = 'rbi_br_OTHERBATCH01';

try {
  // 1. Verify emulator health
  await test('Emulator connectivity verified at 127.0.0.1:8080 (demo-dcard-local)', async () => {
    const res = await fetch(`http://${EMU_HOST}:${EMU_PORT}/`);
    assert.equal(res.status, 200);
    const txt = (await res.text()).trim();
    assert.equal(txt, 'Ok');
  });

  // 2. Seed official protected doc + unrelated batch doc
  const baseLat = 30.74;
  const baseLng = 76.65;
  await emuWriteDoc('bank_branches', officialDocId, {
    bank_name: 'State Bank of India',
    branch_type: 'BRANCH',
    ifsc: 'SBIN000OFFICIAL',
    state: 'Punjab',
    latitude: baseLat,
    longitude: baseLng,
    geohash: encodeGeohash(baseLat, baseLng, 6),
    sourceType: 'official',
    importBatchId: null
  });
  seededIds.push(officialDocId);

  await emuWriteDoc('bank_branches', otherBatchDocId, {
    bank_name: 'HDFC Bank',
    branch_type: 'BRANCH',
    ifsc: 'HDFC000OTHER',
    state: 'Punjab',
    latitude: baseLat + 0.001,
    longitude: baseLng + 0.001,
    geohash: encodeGeohash(baseLat + 0.001, baseLng + 0.001, 6),
    sourceType: 'directory',
    importBatchId: OTHER_BATCH_ID
  });
  seededIds.push(otherBatchDocId);

  // 3. Batch writer + retry + idempotency + duplicate protection + checkpoint resume
  const rawCandidates = [
    // Duplicate of protected official record (must be skipped!)
    {
      docId: officialDocId,
      ifsc: 'SBIN000OFFICIAL',
      bank_name: 'State Bank of India',
      branch_type: 'BRANCH',
      state: 'Punjab',
      latitude: baseLat,
      longitude: baseLng,
      geohash: encodeGeohash(baseLat, baseLng, 6),
      sourceType: 'directory',
      importBatchId: TEST_BATCH_ID
    },
    // 8 distinct categories
    ...CATEGORIES.map((cat, idx) => {
      const lat = baseLat + 0.002 + idx * 0.002;
      const lng = baseLng + 0.002 + idx * 0.002;
      const ifsc = cat === 'BRANCH' ? `SBIN000EMU1` : null;
      return {
        docId: buildDeterministicLocationId({
          layer: cat === 'BRANCH' ? 'branches' : 'service-points',
          bankId: 'sbi',
          ifsc,
          sourceRow: `emu_${idx + 1}`
        }),
        ifsc,
        bank_name: 'State Bank of India',
        branch_type: cat,
        state: idx % 2 === 0 ? 'Punjab' : 'PUNJAB',
        latitude: lat,
        longitude: lng,
        geohash: encodeGeohash(lat, lng, 6),
        sourceType: 'directory',
        importBatchId: TEST_BATCH_ID
      };
    })
  ];
  // Duplicate entry for idempotency check
  rawCandidates.push({ ...rawCandidates[1] });

  let checkpointState = null;
  await test('Batch writer enforces limits, skips duplicates/official, retries, writes to emulator, and resumes', async () => {
    // Limit check
    const huge = Array.from({ length: 600 }, (_, i) => ({ docId: `tmp_${i}` }));
    assert.ok(chunkRecords(huge, 1000).every((b) => b.length <= 450));

    const { queue, duplicatesSkipped, officialProtectedSkipped } = prepareIdempotentQueue({
      records: rawCandidates,
      protectedOfficialIds: new Set([officialDocId]),
      protectedOfficialIfscs: new Set(['SBIN000OFFICIAL'])
    });
    assert.equal(officialProtectedSkipped, 1);
    assert.equal(duplicatesSkipped, 1);
    assert.equal(queue.length, 8);

    let failOnce = true;
    const run1 = await runResumableBatchImport({
      records: queue,
      importBatchId: TEST_BATCH_ID,
      batchSize: 4,
      maxRetries: 2,
      baseDelayMs: 20,
      onCheckpoint: (cp) => { checkpointState = cp; },
      commitFn: async (batch, batchIdx) => {
        if (batchIdx === 1 && failOnce) {
          failOnce = false;
          throw new Error('Simulated transient emulator write error');
        }
        for (const rec of batch) {
          await emuWriteDoc('bank_branches', rec.docId, rec);
          seededIds.push(rec.docId);
        }
      }
    });
    assert.equal(run1.completedBatches, 2);
    assert.equal(run1.retriesUsed, 1);
    assert.equal(run1.writtenCount, 8);

    // Resume skips completed batches
    const run2 = await runResumableBatchImport({
      records: queue,
      importBatchId: TEST_BATCH_ID,
      batchSize: 4,
      checkpointState,
      commitFn: async () => { throw new Error('Should not re-run completed batch'); }
    });
    assert.equal(run2.skippedCompletedBatches, 2);
    assert.equal(run2.writtenCount, 0);
  });

  // 4. Write import_history doc, verify unauthenticated read is BLOCKED by rules, and verify admin read succeeds
  await test('import_history enforces admin-only rule and tracks batch state on emulator', async () => {
    await emuWriteDoc('import_history', TEST_BATCH_ID, {
      importBatchId: TEST_BATCH_ID,
      sourceType: 'directory',
      status: 'COMPLETED_SIMULATION',
      writtenCount: 8,
      completedBatches: 2,
      failedBatches: 0
    });
    // Unauthenticated client read MUST be denied by firestore.rules
    await assert.rejects(
      () => getDocs(query(collection(db, 'import_history'), where('importBatchId', '==', TEST_BATCH_ID))),
      /permission|false for 'list'/i
    );
    // Emulator admin REST read MUST succeed
    const adminRes = await fetch(`${REST_BASE}/import_history/${encodeURIComponent(TEST_BATCH_ID)}`, {
      headers: { Authorization: 'Bearer owner' }
    });
    assert.equal(adminRes.status, 200);
    const adminDoc = await adminRes.json();
    assert.equal(adminDoc.fields.importBatchId.stringValue, TEST_BATCH_ID);
    assert.equal(adminDoc.fields.writtenCount.integerValue, '8');
  });

  // 5. Real Firestore SDK geohash range + branch_type equality query (verifies index #1 pattern!)
  const emuExecutor = async ({ start, end, type, limit: lim, startAfter: sa }) => {
    const constraints = [
      where('geohash', '>=', start),
      where('geohash', '<=', end)
    ];
    if (type && type !== 'All') {
      constraints.unshift(where('branch_type', '==', type));
    }
    constraints.push(orderBy('geohash', 'asc'));
    if (sa) constraints.push(fsStartAfter(sa));
    constraints.push(fsLimit(lim));
    const snap = await getDocs(query(collection(db, 'bank_branches'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  };

  await test('Real Firestore Emulator serves geohash range + branch_type queries cleanly for all 8 categories', async () => {
    for (const cat of CATEGORIES) {
      const res = await getNearbyBranches({
        lat: baseLat,
        lng: baseLng,
        radiusKm: 15,
        type: cat,
        queryExecutor: emuExecutor
      });
      assert.ok(res.data.length >= 1, `Expected >=1 emulator doc for category ${cat}`);
      for (const d of res.data) {
        assert.equal(matchesTypeFilter(d, cat), true);
      }
    }
  });

  // 6. Real Emulator multi-prefix dedup + cursor pagination (zero missing, zero repeated)
  await test('Real Firestore Emulator cursor pagination traverses all 10 records with zero gaps/duplicates', async () => {
    const collected = [];
    let cursor = null;
    let pages = 0;
    do {
      const res = await getNearbyBranches({
        lat: baseLat,
        lng: baseLng,
        radiusKm: 15,
        limit: 3,
        cursor,
        queryExecutor: emuExecutor
      });
      pages++;
      collected.push(...res.data.map((d) => d.id));
      cursor = res.pagination.nextCursor;
      assert.ok(pages <= 10);
    } while (cursor);

    assert.equal(pages, 4); // 10 docs / 3 per page = 4 pages
    assert.equal(collected.length, 10);
    assert.equal(new Set(collected).size, 10);
  });

  // 7. State normalization across all 36 States/UTs & 42 raw labels
  await test('State normalization resolves all 36 canonical States/UTs and all 42 raw labels', () => {
    assert.equal(CANONICAL_INDIA_STATES_UTS.length, 36);
    for (const s of CANONICAL_INDIA_STATES_UTS) {
      assert.equal(normalizeIndianState(s).isAmbiguous, false);
    }
    for (const [raw, expected] of Object.entries(RAW_STATE_EXPLICIT_MAP)) {
      const res = normalizeIndianState(raw);
      assert.equal(res.isAmbiguous, false);
      assert.equal(res.canonicalState, expected);
    }
    assert.equal(normalizeIndianState('FakeStateXYZ').isAmbiguous, true);
  });

  // 8. Strict Rollback against real emulator docs
  await test('Strict rollback deletes ONLY emu-test-batch-1 directory docs; protects official & other batch', async () => {
    const snap = await getDocs(collection(db, 'bank_branches'));
    const allDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const targets = selectRollbackCandidates(allDocs, TEST_BATCH_ID);
    assert.equal(targets.length, 8);
    for (const t of targets) {
      assert.equal(t.importBatchId, TEST_BATCH_ID);
      assert.equal(t.sourceType, 'directory');
      await emuDeleteDoc('bank_branches', t.id);
    }
    const afterSnap = await getDocs(collection(db, 'bank_branches'));
    const remainingIds = new Set(afterSnap.docs.map((d) => d.id));
    assert.equal(remainingIds.size, 2);
    assert.equal(remainingIds.has(officialDocId), true);
    assert.equal(remainingIds.has(otherBatchDocId), true);
  });
} finally {
  // Clean up remaining isolated emulator test docs ONLY
  await emuDeleteDoc('bank_branches', officialDocId);
  await emuDeleteDoc('bank_branches', otherBatchDocId);
  await emuDeleteDoc('import_history', TEST_BATCH_ID);
  await deleteApp(app);
}

console.log(`\nLIVE Firestore Emulator Test Summary (${PROJECT_ID} @ ${EMU_HOST}:${EMU_PORT}): ${passed}/${passed + failed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
