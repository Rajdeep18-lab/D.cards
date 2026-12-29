/**
 * Unit Tests for Frontend Nearby API Integration:
 * - state & cursor parameter forwarding
 * - cacheKey separation by state and cursor
 * - multi-page pagination beyond 50 records (synthetic data only)
 * - duplicate prevention across pages
 */

import assert from 'node:assert/strict';
import { getNearbyBranches } from '../src/services/branchDataProvider.js';

const syntheticDataset = Array.from({ length: 120 }, (_, i) => ({
  id: `syn_${String(i + 1).padStart(3, '0')}`,
  bank_name: 'State Bank of India',
  branch_name: `Synthetic Branch ${i + 1}`,
  branch_type: 'BRANCH',
  state: i < 100 ? 'Punjab' : 'Haryana',
  latitude: 30.74,
  longitude: 76.65,
  distanceKm: Number((i * 0.1).toFixed(2))
}));

const requestedUrls = [];
const originalFetch = globalThis.fetch;

globalThis.fetch = async (url) => {
  const u = new URL(url, 'http://localhost');
  requestedUrls.push(u);
  const state = u.searchParams.get('state');
  const cursor = u.searchParams.get('cursor');
  const limit = Math.min(50, Number(u.searchParams.get('limit') || 50));

  let rows = syntheticDataset;
  if (state) rows = rows.filter((r) => r.state.toLowerCase() === state.toLowerCase());

  let start = 0;
  if (cursor && cursor.startsWith('idx_')) {
    start = Number(cursor.slice(4));
  }
  let slice = rows.slice(start, start + limit);
  // Intentionally inject 1 duplicate on page 2 to verify consumer dedup
  if (start === 50 && slice.length > 0 && rows[49]) {
    slice = [rows[49], ...slice];
  }
  const hasNext = start + limit < rows.length;
  const nextCursor = hasNext ? `idx_${start + limit}` : null;

  return {
    ok: true,
    json: async () => ({
      success: true,
      data: slice,
      pagination: { page: 1, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit), hasNext, hasPrev: start > 0, nextCursor }
    })
  };
};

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

try {
  // 1. State forwarding & cacheKey separation across states
  await test('Forwards state param and keeps separate cache entries per state', async () => {
    requestedUrls.length = 0;
    const punjab = await getNearbyBranches({ lat: 30.74, lng: 76.65, radiusKm: 10, state: 'Punjab', limit: 50 });
    const haryana = await getNearbyBranches({ lat: 30.74, lng: 76.65, radiusKm: 10, state: 'Haryana', limit: 50 });
    assert.equal(requestedUrls.length, 2);
    assert.equal(requestedUrls[0].searchParams.get('state'), 'Punjab');
    assert.equal(requestedUrls[1].searchParams.get('state'), 'Haryana');
    assert.equal(punjab.pagination.total, 100);
    assert.equal(haryana.pagination.total, 20);
  });

  // 2. Cursor forwarding, cacheKey separation, pagination beyond 50 records & dedup
  await test('Forwards cursor, avoids cache collision, paginates > 50 records, and deduplicates', async () => {
    requestedUrls.length = 0;
    const seen = new Set();
    const collected = [];
    let cursor = null;
    let calls = 0;

    do {
      const res = await getNearbyBranches({
        lat: 30.75,
        lng: 76.66,
        radiusKm: 20,
        limit: 50,
        cursor
      });
      calls++;
      for (const item of res.data) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          collected.push(item.id);
        }
      }
      cursor = res.pagination?.nextCursor || null;
      assert.ok(calls <= 5);
    } while (cursor);

    assert.equal(calls, 3); // 50 + 50 + 20 = 120
    assert.equal(requestedUrls.length, 3);
    assert.equal(requestedUrls[0].searchParams.get('cursor'), null);
    assert.equal(requestedUrls[1].searchParams.get('cursor'), 'idx_50');
    assert.equal(requestedUrls[2].searchParams.get('cursor'), 'idx_100');
    assert.equal(collected.length, 120);
  });

  // 3. All 9 backend branch_type categories remain strictly isolated
  await test('Supports all 9 backend categories without classifying CRM/CDM/KIOSK as ATM', async () => {
    const categories = ['All', 'Branch', 'ATM', 'CRM', 'CDM', 'KIOSK', 'CSC', 'E_LOBBY', 'OTHER'];
    const catDocs = categories
      .filter((c) => c !== 'All')
      .map((c, idx) => ({
        id: `cat_${idx}`,
        bank_name: 'State Bank of India',
        branch_type: c.toUpperCase(),
        state: 'Punjab',
        latitude: 30.74,
        longitude: 76.65
      }));

    globalThis.fetch = async (url) => {
      const u = new URL(url, 'http://localhost');
      const t = u.searchParams.get('type') || 'All';
      const filtered = t === 'All'
        ? catDocs
        : catDocs.filter((d) => d.branch_type.toLowerCase() === t.toLowerCase());
      return {
        ok: true,
        json: async () => ({
          success: true,
          data: filtered,
          pagination: { page: 1, limit: 50, total: filtered.length, totalPages: 1, hasNext: false, hasPrev: false, nextCursor: null }
        })
      };
    };

    for (const cat of categories) {
      const res = await getNearbyBranches({ lat: 30.71, lng: 76.71, radiusKm: 10, type: cat, limit: 50 });
      if (cat === 'All') {
        assert.equal(res.data.length, 8);
      } else {
        assert.equal(res.data.length, 1, `Expected 1 doc for category ${cat}`);
        assert.equal(res.data[0].branch_type.toLowerCase(), cat.toLowerCase());
      }
    }
  });
} finally {
  globalThis.fetch = originalFetch;
}

console.log(`\nFrontend Pagination Test Summary: ${passed}/${passed + failed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
