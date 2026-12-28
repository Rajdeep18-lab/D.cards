/**
 * Read-Only COMPLETE INDIA (36 States/UTs) Import Readiness Manifest Generator.
 *
 * Scans ALL rows in:
 *   - scratch/geodata/bank-branches.csv      (expected 162,114)
 *   - scratch/geodata/bank-service-points.csv (expected 216,858)
 * Cross-checks against:
 *   - src/data/bankBranchesData.js           (297 official protected records)
 *   - scripts/unresolved-ifsc-report.json    (15 quarantined + 2 legitimate)
 *
 * Outputs scripts/india-wide-import-manifest.json.
 * ZERO Firestore writes. ZERO imports. ZERO branches.js modifications.
 */

import fs from 'node:fs';
import readline from 'node:readline';
import { BANK_BRANCHES } from '../src/data/bankBranchesData.js';
import { buildDeterministicLocationId, encodeGeohash } from '../src/utils/geohash.js';
import { CANONICAL_INDIA_STATES_UTS, normalizeIndianState } from '../src/utils/indiaStateNormalizer.js';

const BATCH_ID = 'india-wide-rbi-2025-12-28-v1';
const BATCH_SIZE = 400;

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function mapServiceSubtype(subtype) {
  const s = String(subtype || '').toLowerCase();
  if (s.includes('recycler') || s.includes('crm')) return 'CRM';
  if (s.includes('cash deposit') || s.includes('cdm') || s.includes('banm')) return 'CDM';
  if (s.includes('kiosk')) return 'KIOSK';
  if (s.includes('e-lobby')) return 'E_LOBBY';
  if (s.includes('customer service') || s.includes('csc')) return 'CSC';
  if (s.includes('atm')) return 'ATM';
  return 'OTHER';
}

async function main() {
  const unresolvedReport = JSON.parse(fs.readFileSync('scripts/unresolved-ifsc-report.json', 'utf8'));
  const officialIfscs = new Set(
    BANK_BRANCHES.map((b) => String(b.ifsc || '').trim().toUpperCase()).filter(Boolean)
  );

  // Counters
  let totalBranchRows = 0;
  let invalidBranchCoords = 0;
  let missingBranchIfsc = 0;
  let officialBranchMatchesSkipped = 0;
  let intraBranchDuplicatesSkipped = 0;
  let newBranchCandidates = 0;
  const ambiguousBranchStates = new Set();
  const uniqueBanksInBranches = new Set();
  const seenBranchIds = new Set();
  const newBranchIfscs = new Set();
  const stateStats = {};

  for (const s of CANONICAL_INDIA_STATES_UTS) {
    stateStats[s] = { rawBranches: 0, newBranches: 0, rawServicePoints: 0, newServicePoints: 0 };
  }

  // 1. Stream bank-branches.csv
  {
    const rl = readline.createInterface({
      input: fs.createReadStream('scratch/geodata/bank-branches.csv'),
      crlfDelay: Infinity
    });
    let header = null;
    for await (const line of rl) {
      if (!header) {
        header = parseCsvLine(line);
        continue;
      }
      totalBranchRows++;
      const cols = parseCsvLine(line);
      const bank = cols[1] ?? '';
      const rawState = cols[13] || cols[7] || '';
      const ifsc = String(cols[12] || '').trim().toUpperCase();
      const sourceRow = cols[0] ?? '';
      const lat = parseFloat(cols[16]);
      const lng = parseFloat(cols[17]);

      if (bank) uniqueBanksInBranches.add(bank.trim());
      if (!ifsc) missingBranchIfsc++;
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        invalidBranchCoords++;
        continue;
      }

      const norm = normalizeIndianState(rawState);
      if (norm.isAmbiguous) {
        ambiguousBranchStates.add(rawState);
      } else {
        stateStats[norm.canonicalState].rawBranches++;
      }

      if (ifsc && officialIfscs.has(ifsc)) {
        officialBranchMatchesSkipped++;
        continue;
      }

      const docId = buildDeterministicLocationId({
        layer: 'branches',
        bankId: bank,
        ifsc: ifsc || null,
        sourceRow
      });
      if (seenBranchIds.has(docId)) {
        intraBranchDuplicatesSkipped++;
        continue;
      }
      seenBranchIds.add(docId);
      if (ifsc) newBranchIfscs.add(ifsc);
      encodeGeohash(lat, lng, 6); // validate geohash generation on every row

      newBranchCandidates++;
      if (!norm.isAmbiguous) {
        stateStats[norm.canonicalState].newBranches++;
      }
    }
  }

  // 2. Stream bank-service-points.csv
  let totalServicePointRows = 0;
  let invalidSpCoords = 0;
  let missingSpIfsc = 0;
  let officialSpMatchesSkipped = 0;
  let spFoldedStrictIfsc = 0;
  let newSeparateSpCandidates = 0;
  const ambiguousSpStates = new Set();
  const spCategoryCounts = {};
  const uniqueBanksInSp = new Set();

  {
    const rl = readline.createInterface({
      input: fs.createReadStream('scratch/geodata/bank-service-points.csv'),
      crlfDelay: Infinity
    });
    let header = null;
    for await (const line of rl) {
      if (!header) {
        header = parseCsvLine(line);
        continue;
      }
      totalServicePointRows++;
      const cols = parseCsvLine(line);
      const bank = cols[1] ?? '';
      const type = cols[5] ?? '';
      const subtype = cols[6] ?? '';
      const rawState = cols[13] || cols[7] || '';
      const ifsc = String(cols[12] || '').trim().toUpperCase();
      const lat = parseFloat(cols[16]);
      const lng = parseFloat(cols[17]);

      if (bank) uniqueBanksInSp.add(bank.trim());
      if (!ifsc) missingSpIfsc++;
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        invalidSpCoords++;
        continue;
      }

      const norm = normalizeIndianState(rawState);
      if (norm.isAmbiguous) {
        ambiguousSpStates.add(rawState);
      } else {
        stateStats[norm.canonicalState].rawServicePoints++;
      }

      if (ifsc && officialIfscs.has(ifsc)) {
        officialSpMatchesSkipped++;
        continue;
      }
      if (ifsc && newBranchIfscs.has(ifsc)) {
        spFoldedStrictIfsc++;
        continue;
      }

      const cat = mapServiceSubtype(subtype || type);
      spCategoryCounts[cat] = (spCategoryCounts[cat] || 0) + 1;
      newSeparateSpCandidates++;
      if (!norm.isAmbiguous) {
        stateStats[norm.canonicalState].newServicePoints++;
      }
    }
  }

  const statesCovered = CANONICAL_INDIA_STATES_UTS.filter(
    (s) => stateStats[s].rawBranches > 0 || stateStats[s].rawServicePoints > 0
  ).length;
  const totalNewDocs = newBranchCandidates + newSeparateSpCandidates;
  const totalWrites = totalNewDocs + 1; // +1 import_history tracking doc
  const estimatedBatches = Math.ceil(totalWrites / BATCH_SIZE);

  const manifest = {
    generatedAt: new Date().toISOString(),
    mode: 'READ_ONLY_NATIONWIDE_MANIFEST_ZERO_WRITES',
    importBatchId: BATCH_ID,
    sourceAttribution: 'Reserve Bank of India, DataMeet. Bank Branches and Service Points (RBI). 2025.',
    totals: {
      sourceBranchRows: totalBranchRows,
      sourceServicePointRows: totalServicePointRows,
      totalSourceRecords: totalBranchRows + totalServicePointRows,
      uniqueBanksInBranches: uniqueBanksInBranches.size,
      uniqueBanksInServicePoints: uniqueBanksInSp.size,
      canonicalStatesAndUTsCovered: `${statesCovered}/${CANONICAL_INDIA_STATES_UTS.length}`,
      ambiguousBranchStates: Array.from(ambiguousBranchStates),
      ambiguousServicePointStates: Array.from(ambiguousSpStates)
    },
    dataQuality: {
      invalidBranchCoords,
      missingBranchIfsc,
      invalidSpCoords,
      missingSpIfsc,
      intraBranchDuplicatesSkipped,
      officialBranchMatchesSkipped,
      officialSpMatchesSkipped,
      spFoldedStrictIfsc
    },
    plannedWrites: {
      newBranchCandidates,
      newSeparateServicePointCandidates: newSeparateSpCandidates,
      separateServicePointCategories: spCategoryCounts,
      importHistoryDocs: 1,
      totalPlannedFirestoreDocs: totalNewDocs,
      totalPlannedFirestoreWrites: totalWrites,
      batchSize: BATCH_SIZE,
      estimatedBatches
    },
    protectionAndQuarantine: {
      existingOfficialProtectedCount: BANK_BRANCHES.length,
      legitimateUnchangedRecords: unresolvedReport.legitimateAbsentFrom2025RbiSnapshot.length,
      unresolvedQuarantinedRecords: unresolvedReport.unresolvedRecords.length,
      coordinateOnlyFoldingPerformed: false,
      rollbackFilter: `importBatchId == '${BATCH_ID}' && sourceType == 'directory'`
    },
    stateStats,
    safetyVerification: {
      firestoreWritesExecuted: 0,
      productionImportsExecuted: 0,
      branchesJsModified: false,
      indexesDeployed: false,
      rulesDeployed: false,
      githubPushes: 0,
      vercelDeployments: 0
    }
  };

  fs.writeFileSync('scripts/india-wide-import-manifest.json', JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify({ ...manifest, stateStats: `[${statesCovered} canonical States/UTs written to scripts/india-wide-import-manifest.json]` }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
