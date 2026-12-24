# D.CARD — Nationwide Query Architecture Report

- **Target Scale**: `339,617` documents (`145,455` new branches + `194,161` separate service points + `1` `import_history` doc).
- **Core Rule**: **Never** load all `339,617` documents into the browser.

## Implemented Building Blocks
1. **Geohash Encoding & Viewport Prefixing** ([geohash.js](file:///c:/Users/lenovo/OneDrive/Desktop/D.cards/src/utils/geohash.js)):
   - `encodeGeohash(lat, lng, 6)` stores a 6-character geohash on each document (~1.2 km × 0.6 km cell).
   - `getGeohashPrefixesForBounds(south, west, north, east, 4)` generates bounded unique prefixes for Firestore range queries (`>= p` and `<= p + '\uf8ff'`).
2. **State Normalization** ([indiaStateNormalizer.js](file:///c:/Users/lenovo/OneDrive/Desktop/D.cards/src/utils/indiaStateNormalizer.js)):
   - Explicit 42 → 36 mapping table preserving `originalSourceLabel` and flagging unknown labels (`isAmbiguous: true`) without guessing.
3. **Deterministic Document IDs**:
   - Branches with IFSC: `rbi_br_<IFSC>`
   - Standalone service points: `rbi_sp_<bankId>_<sourceRow>`
   - Guarantees idempotent re-imports and zero cross-layer collisions.
4. **MapTiler Preservation**: Existing `MapTilerMap.jsx` and `FindMyBankPage.jsx` continue using MapTiler SDK v2.5.1.
