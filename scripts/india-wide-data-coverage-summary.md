# D.CARD — Complete India-Wide Banking Location Coverage Summary

- **Proposed `importBatchId`**: `india-wide-rbi-2025-12-24-v1`
- **Source**: RBI Banking Outlet Locator / India Geodata (`2025`, `EPSG:4326`)
- **Total Records Analyzed**: **`378,972`** (`162,114` branches + `216,858` service points across **`42`** States & UTs)
- **Existing Official Records Protected**: **`297`** (`2` legitimate absent records kept unchanged, `15` quarantined in `india-wide-unresolved-records.json`)
- **Recommendation**: **NO-GO for immediate nationwide write** *(Conditional GO after geohash/state-indexed query layer, Admin SDK setup, and pilot validation)*

## Service-Point Categories (`216,858` total — never collapsed into ATMs)
| Category | Count |
| :--- | ---: |
| ATMs | 160,335 |
| Cash Recycler Machines (CRMs) | 51,397 |
| Electronic Kiosks | 2,330 |
| Cash Deposit Machines (CDMs) | 1,431 |
| Other | 414 |
| Bunch Note Acceptor Machine (BANMs) / Cash Deposit Machines (CDMs) | 391 |
| E-lobby | 335 |
| Customer Service Center (CSC) | 217 |
| Conferencing | 8 |

## Top 10 States / UTs by Total Outlets
| State / UT | Branches | Service Points | Total |
| :--- | ---: | ---: | ---: |
| Tamil Nadu | 12,947 | 25,287 | 38,234 |
| Maharashtra | 14,387 | 23,691 | 38,078 |
| Uttar Pradesh | 19,049 | 18,956 | 38,005 |
| Karnataka | 11,280 | 17,414 | 28,694 |
| West Bengal | 9,876 | 12,102 | 21,978 |
| Gujarat | 9,327 | 12,472 | 21,799 |
| Andhra Pradesh | 8,051 | 9,985 | 18,036 |
| Kerala | 7,196 | 10,705 | 17,901 |
| Madhya Pradesh | 7,811 | 9,499 | 17,310 |
| Telangana | 6,165 | 9,328 | 15,493 |

## Estimated Nationwide Ingestion Volume (Strict IFSC Folding)
- New Branch Documents: **`145,455`**
- New Separate Service-Point Documents: **`194,161`**
- `import_history` Doc: **`1`**
- Total Expected Firestore Writes: **`339,617`** (`850` batches @ `400`/batch)
- Estimated Storage: **`~203.8 MB`**
- Estimated One-Time Write Cost: **`~$0.61`** *(Blaze plan)*

## Safety Verification
- Firestore writes: `0` | Existing records modified: `0` | Deleted: `0` | `branches.js` modified: `false` | Pushed: `0` | Deployed: `0`
