/**
 * Read-Only Chandigarh + SAS Nagar Pilot Manifest Generator.
 *
 * Reads the real offline RBI 2025 CSVs, existing 297 official records (src/data/branches.js),
 * and the 15-record unresolved IFSC quarantine report (scripts/unresolved-ifsc-report.json).
 * Produces scripts/pilot-manifest-chandigarh-sasnagar.json WITHOUT writing to Firestore.
 */

import fs from 'node:fs';
import readline from 'node:readline';
import { BANK_BRANCHES } from '../src/data/bankBranchesData.js';
import { buildDeterministicLocationId, encodeGeohash } from '../src/utils/geohash.js';
import { normalizeIndianState } from '../src/utils/indiaStateNormalizer.js';

const BATCH_ID = 'pilot-chd-sasnagar-2026-12-28-v1';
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

function isPilotRow(stateRaw, districtRaw) {
  const st = String(stateRaw || '').trim().toLowerCase();
  const dist = String(districtRaw || '').trim().toLowerCase();
  if (st.includes('chandigarh')) return true;
  if (st.includes('punjab') && (dist.includes('sas nagar') || dist.includes('mohali') || dist.includes('sahibzada ajit singh'))) {
    return true;
  }
  return false;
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

async function readPilotRows(filePath) {
  const rl = readline.createInterface({ input: fs.createReadStream(filePath), crlfDelay: Infinity });
  let header = null;
  const rows = [];
  for await (const line of rl) {
    if (!header) {
      header = parseCsvLine(line);
      continue;
    }
    const cols = parseCsvLine(line);
    const obj = {};
    for (let i = 0; i < header.length; i++) obj[header[i]] = cols[i] ?? '';
    if (isPilotRow(obj.map_state || obj.source_state, obj.district)) {
      rows.push(obj);
    }
  }
  return rows;
}

async function main() {
  const unresolvedReport = JSON.parse(fs.readFileSync('scripts/unresolved-ifsc-report.json', 'utf8'));
  const officialIfscs = new Set(
    BANK_BRANCHES.map((b) => String(b.ifsc || '').trim().toUpperCase()).filter(Boolean)
  );
  const officialInPilot = BANK_BRANCHES.filter((b) => {
    const c = String(b.city || '').toLowerCase();
    return c.includes('chandigarh') || c.includes('mohali') || c.includes('kharar');
  });

  const rawBranches = await readPilotRows('scratch/geodata/bank-branches.csv');
  const rawServicePoints = await readPilotRows('scratch/geodata/bank-service-points.csv');

  // Deduplicate branches & exclude official overlaps
  const seenBranchIds = new Set();
  const branchCandidates = [];
  let intraDuplicateBranchesSkipped = 0;
  let officialOverlapBranchesSkipped = 0;
  const newBranchIfscs = new Set();

  for (const r of rawBranches) {
    const ifsc = String(r.ifsccode || '').trim().toUpperCase();
    const lat = parseFloat(r.latitude);
    const lng = parseFloat(r.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    if (ifsc && officialIfscs.has(ifsc)) {
      officialOverlapBranchesSkipped++;
      continue;
    }
    const docId = buildDeterministicLocationId({
      layer: 'branches',
      bankId: r.bank,
      ifsc: ifsc || null,
      sourceRow: r.source_row
    });
    if (seenBranchIds.has(docId)) {
      intraDuplicateBranchesSkipped++;
      continue;
    }
    seenBranchIds.add(docId);
    if (ifsc) newBranchIfscs.add(ifsc);

    const st = normalizeIndianState(r.map_state || r.source_state);
    branchCandidates.push({
      docId,
      ifsc: ifsc || null,
      bank: r.bank,
      branch_type: 'BRANCH',
      state: st.canonicalState || r.map_state || r.source_state,
      district: r.district,
      geohash: encodeGeohash(lat, lng, 6),
      sourceType: 'directory',
      importBatchId: BATCH_ID
    });
  }

  // Service points: exclude official IFSC overlaps & strictly fold onsite ONLY by exact IFSC
  let spOfficialMatchedSkipped = 0;
  let spFoldedIntoNewBranches = 0;
  const spCandidates = [];
  const spCategoryCounts = {};

  for (const r of rawServicePoints) {
    const ifsc = String(r.ifsccode || '').trim().toUpperCase();
    const lat = parseFloat(r.latitude);
    const lng = parseFloat(r.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    if (ifsc && officialIfscs.has(ifsc)) {
      spOfficialMatchedSkipped++;
      continue;
    }
    if (ifsc && newBranchIfscs.has(ifsc)) {
      spFoldedIntoNewBranches++;
      continue;
    }
    const category = mapServiceSubtype(r.subtype || r.type);
    spCategoryCounts[category] = (spCategoryCounts[category] || 0) + 1;
    const docId = buildDeterministicLocationId({
      layer: 'service-points',
      bankId: r.bank,
      ifsc: null,
      sourceRow: r.source_row
    });
    spCandidates.push({
      docId,
      category,
      bank: r.bank,
      sourceType: 'directory',
      importBatchId: BATCH_ID
    });
  }

  const totalWrites = branchCandidates.length + spCandidates.length + 1; // +1 import_history doc
  const estimatedBatches = Math.ceil(totalWrites / BATCH_SIZE);

  const manifest = {
    generatedAt: new Date().toISOString(),
    mode: 'DRY_RUN_MANIFEST_ONLY_ZERO_WRITES',
    importBatchId: BATCH_ID,
    geography: 'Chandigarh UT + SAS Nagar (Mohali), Punjab',
    sourceAttribution: 'Reserve Bank of India, DataMeet. Bank Branches and Service Points (RBI). 2025.',
    counts: {
      existingOfficialAllIndia: BANK_BRANCHES.length,
      existingOfficialInPilotArea: officialInPilot.length,
      rawPilotBranches: rawBranches.length,
      intraDuplicateBranchesSkipped,
      officialOverlapBranchesSkipped,
      newBranchCandidates: branchCandidates.length,
      rawPilotServicePoints: rawServicePoints.length,
      servicePointsMatchedOfficialSkipped: spOfficialMatchedSkipped,
      servicePointsFoldedStrictIfsc: spFoldedIntoNewBranches,
      newSeparateServicePointCandidates: spCandidates.length,
      separateServicePointCategories: spCategoryCounts,
      importHistoryDocs: 1,
      totalEstimatedFirestoreWrites: totalWrites,
      batchSize: BATCH_SIZE,
      estimatedBatches
    },
    quarantine: {
      unresolvedFlaggedRecords: unresolvedReport.unresolvedRecords.length,
      legitimateUnchangedRecords: unresolvedReport.legitimateAbsentFrom2025RbiSnapshot.length,
      officialRecordsIncludedInRollback: 0
    },
    sampleCandidateDocIds: {
      branches: branchCandidates.slice(0, 5).map((b) => b.docId),
      servicePoints: spCandidates.slice(0, 5).map((s) => s.docId)
    },
    rollbackManifest: {
      targetImportBatchId: BATCH_ID,
      requiredSourceType: 'directory',
      candidateDocCount: branchCandidates.length + spCandidates.length,
      protectedOfficialDocCount: BANK_BRANCHES.length,
      docIds: [...branchCandidates.map((b) => b.docId), ...spCandidates.map((s) => s.docId)]
    },
    safetyVerification: {
      firestoreWritesExecuted: 0,
      productionImportsExecuted: 0,
      branchesJsModified: false,
      indexesDeployed: false,
      rulesDeployed: false
    }
  };

  fs.writeFileSync('scripts/pilot-manifest-chandigarh-sasnagar.json', JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify({ ...manifest, rollbackManifest: { ...manifest.rollbackManifest, docIds: `[${manifest.rollbackManifest.docIds.length} deterministic IDs]` } }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
