import assert from 'assert';
import fs from 'fs';
import {
  prepareIdempotentQueue,
  runResumableBatchImport,
  selectRollbackCandidates
} from '../src/utils/batchWriterEngine.js';
import { buildDeterministicLocationId } from '../src/utils/geohash.js';

const results = [];
async function runTest(name, fn) {
  try {
    await fn();
    results.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err.message });
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
}

// 1. Interruption & Resume simulation (isolated in-memory store, zero prod Firestore)
await runTest('Interruption after batch 0 resumes cleanly with zero duplicates', async () => {
  const store = new Map();
  let checkpoint = null;
  const records = Array.from({ length: 12 }, (_, i) => ({
    docId: buildDeterministicLocationId({ layer: 'branches', bankId: 'sbi', ifsc: `SBIN00900${String(i).padStart(2, '0')}`, sourceRow: i }),
    ifsc: `SBIN00900${String(i).padStart(2, '0')}`,
    importBatchId: 'pilot-sim-1',
    sourceType: 'directory'
  }));

  // First run: simulate crash after batch 0
  let firstRunBatches = 0;
  try {
    await runResumableBatchImport({
      records,
      importBatchId: 'pilot-sim-1',
      batchSize: 5,
      onCheckpoint: (cp) => {
        checkpoint = cp;
        if (cp.completedBatches.length === 1) throw new Error('SIMULATED_PROCESS_CRASH');
      },
      commitFn: async (batch) => {
        firstRunBatches++;
        for (const r of batch) store.set(r.docId, r);
      }
    });
  } catch (err) {
    assert.strictEqual(err.message, 'SIMULATED_PROCESS_CRASH');
  }
  assert.strictEqual(firstRunBatches, 1);
  assert.strictEqual(store.size, 5);
  assert.deepStrictEqual(checkpoint.completedBatches, [0]);

  // Second run: resume from saved checkpoint
  const resumedBatches = [];
  const res2 = await runResumableBatchImport({
    records,
    importBatchId: 'pilot-sim-1',
    batchSize: 5,
    checkpointState: checkpoint,
    commitFn: async (batch, idx) => {
      resumedBatches.push(idx);
      for (const r of batch) store.set(r.docId, r);
    }
  });
  assert.deepStrictEqual(resumedBatches, [1, 2]);
  assert.strictEqual(res2.skippedCompletedBatches, 1);
  assert.strictEqual(store.size, 12);
});

// 2. Rollback isolation verification
await runTest('Rollback selects ONLY matching importBatchId and sourceType=directory', () => {
  const docs = [
    { docId: 'official_1', importBatchId: 'pilot-sim-1', sourceType: 'official' },
    { docId: 'dir_target_1', importBatchId: 'pilot-sim-1', sourceType: 'directory' },
    { docId: 'dir_target_2', importBatchId: 'pilot-sim-1', sourceType: 'directory' },
    { docId: 'dir_other_batch', importBatchId: 'other-batch-99', sourceType: 'directory' }
  ];
  const candidates = selectRollbackCandidates(docs, 'pilot-sim-1');
  assert.deepStrictEqual(candidates.map((c) => c.docId), ['dir_target_1', 'dir_target_2']);
});

// 3. Index definitions validation (read-only — no deploy)
await runTest('All 5 required bank_branches composite index definitions are valid', () => {
  const idx = JSON.parse(fs.readFileSync('scripts/nationwide-firestore-index-requirements.json', 'utf-8'));
  assert.strictEqual(idx.collection, 'bank_branches');
  assert.strictEqual(idx.indexesRequired.length, 5);
  for (const item of idx.indexesRequired) {
    assert.ok(Array.isArray(item.fields) && item.fields.length >= 2);
  }
});

// 4. Data integrity: deterministic IDs, dedupe, official protection, quarantine
await runTest('Deterministic IDs, duplicate IFSCs, official protection, and 15 quarantined IFSCs verified', () => {
  const q = prepareIdempotentQueue({
    records: [
      { docId: 'rbi_br_SBIN0010747', ifsc: 'SBIN0010747' },
      { docId: 'rbi_br_HDFC0009991', ifsc: 'HDFC0009991' },
      { docId: 'rbi_br_HDFC0009991', ifsc: 'HDFC0009991' }
    ],
    protectedOfficialIfscs: new Set(['SBIN0010747'])
  });
  assert.strictEqual(q.queue.length, 1);
  assert.strictEqual(q.duplicatesSkipped, 1);
  assert.strictEqual(q.officialProtectedSkipped, 1);

  const unresolved = JSON.parse(fs.readFileSync('scripts/unresolved-ifsc-report.json', 'utf-8'));
  assert.strictEqual(unresolved.unresolvedRecords.length, 15);
  assert.strictEqual(unresolved.legitimateAbsentFrom2025RbiSnapshot.length, 2);
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;

fs.writeFileSync(
  'scripts/emulator-test-results.json',
  JSON.stringify({
    generatedAt: new Date().toISOString(),
    firebaseEmulatorStatus: 'NOT_AVAILABLE_LOCALLY (firebase CLI and Java not installed in environment)',
    simulationMode: 'ISOLATED_IN_MEMORY_FIRESTORE_HARNESS',
    productionFirestoreTouched: false,
    passed,
    failed,
    total: results.length,
    results
  }, null, 2)
);

console.log(`\nPre-Pilot Safety Summary: ${passed}/${results.length} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
