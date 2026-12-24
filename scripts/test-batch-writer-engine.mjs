import assert from 'assert';
import fs from 'fs';
import {
  MAX_SAFE_BATCH_SIZE,
  chunkRecords,
  prepareIdempotentQueue,
  runResumableBatchImport,
  selectRollbackCandidates
} from '../src/utils/batchWriterEngine.js';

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

await runTest('chunkRecords enforces Firestore safety cap <= 450 even when 1000 requested', () => {
  const arr = Array.from({ length: 1000 }, (_, i) => ({ docId: `id_${i}` }));
  const batches = chunkRecords(arr, 1000);
  assert.strictEqual(batches[0].length, MAX_SAFE_BATCH_SIZE);
  assert.strictEqual(batches.length, 3);
});

await runTest('prepareIdempotentQueue removes duplicates and protects official records', () => {
  const records = [
    { docId: 'rbi_br_SBIN0010747', ifsc: 'SBIN0010747' }, // protected official IFSC
    { docId: 'rbi_br_HDFC0009999', ifsc: 'HDFC0009999' }, // valid new
    { docId: 'rbi_br_HDFC0009999', ifsc: 'HDFC0009999' }, // duplicate
    { docId: 'official_doc_1', ifsc: null }                // protected official docId
  ];
  const res = prepareIdempotentQueue({
    records,
    protectedOfficialIds: new Set(['official_doc_1']),
    protectedOfficialIfscs: new Set(['SBIN0010747'])
  });
  assert.strictEqual(res.queue.length, 1);
  assert.strictEqual(res.duplicatesSkipped, 1);
  assert.strictEqual(res.officialProtectedSkipped, 2);
});

await runTest('runResumableBatchImport retries transient errors with exponential backoff', async () => {
  const records = Array.from({ length: 5 }, (_, i) => ({ docId: `d_${i}` }));
  let attempts = 0;
  const res = await runResumableBatchImport({
    records,
    importBatchId: 'test-retry-1',
    batchSize: 5,
    baseDelayMs: 5,
    maxRetries: 3,
    commitFn: async () => {
      attempts++;
      if (attempts < 3) throw new Error('Transient Firestore deadline exceeded');
    }
  });
  assert.strictEqual(attempts, 3);
  assert.strictEqual(res.retriesUsed, 2);
  assert.strictEqual(res.writtenCount, 5);
  assert.strictEqual(res.failedBatches.length, 0);
});

await runTest('runResumableBatchImport skips already checkpointed batches on resume', async () => {
  const records = Array.from({ length: 10 }, (_, i) => ({ docId: `r_${i}` }));
  const committedBatchIndices = [];
  const res = await runResumableBatchImport({
    records,
    importBatchId: 'test-resume-1',
    batchSize: 5,
    checkpointState: { completedBatches: [0] },
    commitFn: async (_batch, idx) => {
      committedBatchIndices.push(idx);
    }
  });
  assert.deepStrictEqual(committedBatchIndices, [1]);
  assert.strictEqual(res.skippedCompletedBatches, 1);
  assert.strictEqual(res.writtenCount, 5);
  assert.strictEqual(res.completedBatches, 2);
});

await runTest('runResumableBatchImport isolates permanently failing batch and completes remaining', async () => {
  const records = Array.from({ length: 10 }, (_, i) => ({ docId: `f_${i}` }));
  const res = await runResumableBatchImport({
    records,
    importBatchId: 'test-fail-1',
    batchSize: 5,
    baseDelayMs: 5,
    maxRetries: 1,
    commitFn: async (_batch, idx) => {
      if (idx === 0) throw new Error('Permanent batch error');
    }
  });
  assert.strictEqual(res.failedBatches.length, 1);
  assert.strictEqual(res.failedBatches[0].batchIndex, 0);
  assert.strictEqual(res.writtenCount, 5);
});

await runTest('selectRollbackCandidates deletes ONLY targetBatchId + sourceType=directory', () => {
  const docs = [
    { docId: 'a', importBatchId: 'b1', sourceType: 'official' },
    { docId: 'b', importBatchId: 'b1', sourceType: 'directory' },
    { docId: 'c', importBatchId: 'b2', sourceType: 'directory' }
  ];
  const out = selectRollbackCandidates(docs, 'b1');
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].docId, 'b');
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;

fs.writeFileSync(
  'scripts/batch-writer-test-results.json',
  JSON.stringify({ generatedAt: new Date().toISOString(), passed, failed, total: results.length, results }, null, 2)
);

console.log(`\nBatch Writer Summary: ${passed}/${results.length} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
