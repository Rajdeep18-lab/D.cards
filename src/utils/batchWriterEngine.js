/**
 * Reusable, zero-dependency Batch Writer Engine for Firestore nationwide imports.
 * Provides:
 * - Batch size enforcement (max 450, default 400 — safely below Firestore 500-op limit)
 * - Exponential backoff retry with jitter
 * - Progress checkpointing & safe resume across interruptions
 * - Failed-batch / failed-record logging
 * - Deterministic duplicate prevention
 * - Safe rollback filtering (ONLY importBatchId + sourceType === 'directory')
 */

export const MAX_SAFE_BATCH_SIZE = 450;
export const DEFAULT_BATCH_SIZE = 400;

export function chunkRecords(records, batchSize = DEFAULT_BATCH_SIZE) {
  const safeSize = Math.max(1, Math.min(Number(batchSize) || DEFAULT_BATCH_SIZE, MAX_SAFE_BATCH_SIZE));
  const batches = [];
  for (let i = 0; i < records.length; i += safeSize) {
    batches.push(records.slice(i, i + safeSize));
  }
  return batches;
}

export async function retryWithExponentialBackoff(fn, { maxRetries = 3, baseDelayMs = 200, onRetry = null } = {}) {
  let attempt = 0;
  while (true) {
    try {
      return await fn(attempt);
    } catch (err) {
      attempt++;
      if (attempt > maxRetries) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 50);
      const delay = baseDelayMs * Math.pow(2, attempt - 1) + jitter;
      if (typeof onRetry === 'function') {
        onRetry({ attempt, delay, error: err?.message || String(err) });
      }
      await new Promise((res) => setTimeout(res, delay));
    }
  }
}

/**
 * Deduplicates records by deterministic docId before batching.
 * Also excludes any record whose docId or IFSC matches protected official records.
 */
export function prepareIdempotentQueue({ records, protectedOfficialIds = new Set(), protectedOfficialIfscs = new Set() }) {
  const seenIds = new Set();
  const queue = [];
  let duplicatesSkipped = 0;
  let officialProtectedSkipped = 0;

  for (const rec of records) {
    const id = rec.docId;
    const ifsc = rec.ifsc ? String(rec.ifsc).trim().toUpperCase() : null;
    if ((id && protectedOfficialIds.has(id)) || (ifsc && protectedOfficialIfscs.has(ifsc))) {
      officialProtectedSkipped++;
      continue;
    }
    if (!id || seenIds.has(id)) {
      duplicatesSkipped++;
      continue;
    }
    seenIds.add(id);
    queue.push(rec);
  }

  return { queue, duplicatesSkipped, officialProtectedSkipped };
}

/**
 * Executes a resumable batched write using a caller-supplied commitFn(batch, batchIndex).
 * Tracks completedBatches in checkpointState so interrupted runs resume cleanly.
 */
export async function runResumableBatchImport({
  records,
  importBatchId,
  batchSize = DEFAULT_BATCH_SIZE,
  commitFn,
  checkpointState = null,
  onCheckpoint = null,
  maxRetries = 3,
  baseDelayMs = 100
}) {
  const batches = chunkRecords(records, batchSize);
  const completed = new Set(checkpointState?.completedBatches || []);
  const failedBatches = [];
  let writtenCount = 0;
  let skippedCompletedBatches = 0;
  let retriesUsed = 0;

  for (let i = 0; i < batches.length; i++) {
    if (completed.has(i)) {
      skippedCompletedBatches++;
      continue;
    }
    const batch = batches[i];
    let committed = false;
    try {
      await retryWithExponentialBackoff(
        () => commitFn(batch, i),
        {
          maxRetries,
          baseDelayMs,
          onRetry: () => {
            retriesUsed++;
          }
        }
      );
      committed = true;
    } catch (err) {
      failedBatches.push({
        batchIndex: i,
        recordCount: batch.length,
        docIds: batch.map((r) => r.docId),
        error: err?.message || String(err)
      });
    }

    if (committed) {
      completed.add(i);
      writtenCount += batch.length;
      if (typeof onCheckpoint === 'function') {
        onCheckpoint({
          importBatchId,
          totalBatches: batches.length,
          completedBatches: Array.from(completed).sort((a, b) => a - b),
          failedBatches,
          updatedAt: new Date().toISOString()
        });
      }
    }
  }

  return {
    importBatchId,
    totalBatches: batches.length,
    completedBatches: completed.size,
    skippedCompletedBatches,
    writtenCount,
    retriesUsed,
    failedBatches
  };
}

/**
 * Strict rollback filter: ONLY selects records created by the target importBatchId
 * AND marked sourceType === 'directory'. Never selects sourceType === 'official'.
 */
export function selectRollbackCandidates(docs, targetBatchId) {
  return docs.filter(
    (d) => d.importBatchId === targetBatchId && d.sourceType === 'directory'
  );
}
