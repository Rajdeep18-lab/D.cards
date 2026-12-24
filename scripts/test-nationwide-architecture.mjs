import assert from 'assert';
import fs from 'fs';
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

const results = [];
function runTest(name, fn) {
  try {
    fn();
    results.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err.message });
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
}

// 1. All 42 raw labels map cleanly into exactly 36 canonical States & UTs
runTest('State normalization maps 42 raw labels to exactly 36 canonical States/UTs', () => {
  const rawKeys = Object.keys(RAW_STATE_EXPLICIT_MAP);
  assert.strictEqual(rawKeys.length, 42, `Expected 42 raw labels, got ${rawKeys.length}`);
  const mapped = new Set(rawKeys.map((k) => normalizeIndianState(k).canonicalState));
  assert.strictEqual(mapped.size, 36, `Expected 36 canonical states/UTs, got ${mapped.size}`);
  for (const c of CANONICAL_INDIA_STATES_UTS) {
    assert.ok(mapped.has(c), `Missing canonical state: ${c}`);
  }
});

// 2. Ambiguous / unknown state labels are NOT guessed
runTest('Ambiguous or unknown state labels return isAmbiguous: true', () => {
  const res = normalizeIndianState('Unknown Territory XYZ');
  assert.strictEqual(res.canonicalState, null);
  assert.strictEqual(res.isAmbiguous, true);
  assert.strictEqual(res.originalSourceLabel, 'Unknown Territory XYZ');
});

// 3. Geohash encoding produces deterministic 6-char hash for Kharar/Chandigarh
runTest('Geohash encoder returns deterministic valid precision-6 hash', () => {
  const gh1 = encodeGeohash(30.7463, 76.6469, 6);
  const gh2 = encodeGeohash(30.7463, 76.6469, 6);
  assert.strictEqual(gh1, gh2);
  assert.strictEqual(gh1.length, 6);
});

// 4. Viewport geohash prefix generator returns bounded unique prefixes
runTest('Viewport bounds return bounded unique geohash prefixes', () => {
  const prefixes = getGeohashPrefixesForBounds(30.65, 76.60, 30.80, 76.85, 4);
  assert.ok(prefixes.length >= 1 && prefixes.length <= 25);
});

// 5. Deterministic document IDs guarantee idempotency across reruns
runTest('Deterministic location IDs are idempotent and layer-isolated', () => {
  const b1 = buildDeterministicLocationId({ layer: 'branches', bankId: 'sbi', ifsc: 'SBIN0010747', sourceRow: 1 });
  const b2 = buildDeterministicLocationId({ layer: 'branches', bankId: 'sbi', ifsc: 'SBIN0010747', sourceRow: 99 });
  assert.strictEqual(b1, b2);
  assert.strictEqual(b1, 'rbi_br_SBIN0010747');
  const sp = buildDeterministicLocationId({ layer: 'service-points', bankId: 'sbi', ifsc: null, sourceRow: 5 });
  assert.strictEqual(sp, 'rbi_sp_sbi_5');
});

// 6. Quarantine report contains all 15 unresolved records & 2 legitimate records
runTest('Quarantine report preserves 15 unresolved IFSCs and 2 legitimate records', () => {
  const rep = JSON.parse(fs.readFileSync('scripts/unresolved-ifsc-report.json', 'utf-8'));
  assert.strictEqual(rep.unresolvedRecords.length, 15);
  assert.strictEqual(rep.legitimateAbsentFrom2025RbiSnapshot.length, 2);
  assert.strictEqual(rep.summary.totalExistingOfficialRecords, 297);
});

// 7. Rollback isolation filter simulation
runTest('Rollback selector targets ONLY matching importBatchId and sourceType=directory', () => {
  const docs = [
    { id: '1', sourceType: 'official', importBatchId: 'batch-1' },
    { id: '2', sourceType: 'directory', importBatchId: 'batch-1' },
    { id: '3', sourceType: 'directory', importBatchId: 'batch-2' }
  ];
  const toDelete = docs.filter((d) => d.importBatchId === 'batch-1' && d.sourceType === 'directory');
  assert.strictEqual(toDelete.length, 1);
  assert.strictEqual(toDelete[0].id, '2');
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;

fs.writeFileSync(
  'scripts/nationwide-test-results.json',
  JSON.stringify({ generatedAt: new Date().toISOString(), passed, failed, total: results.length, results }, null, 2)
);

console.log(`\nSummary: ${passed}/${results.length} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
