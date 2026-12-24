# D.CARD — Nationwide Import Engine Audit

- **Batch Limit**: Configurable, default `400` ops/batch (safely under Firestore's `500`-write limit).
- **Idempotency**: Deterministic IDs (`rbi_br_<IFSC>`, `rbi_sp_<bankId>_<sourceRow>`).
- **Official Record Protection**: Any record matching existing `sourceType: 'official'` is skipped and never overwritten.
- **Quarantine Reference**: `15` unresolved IFSCs tracked in `scripts/unresolved-ifsc-report.json`; `2` legitimate records (`UBIN0917940`, `AUBL0002736`) preserved untouched.
- **Rollback Isolation**: Every imported document carries `importBatchId` and `sourceType: 'directory'`. Rollback deletes strictly `where('importBatchId', '==', '<batchId>') && where('sourceType', '==', 'directory')`.
- **Dry-Run Default**: `--dry-run` is enabled by default.
