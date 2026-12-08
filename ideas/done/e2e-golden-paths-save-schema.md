---
status: done
added: 2026-12-01
---

# e2e-golden-paths-save-schema (from e2e-stale-specs-after-app-changes)

## Problem

golden-paths case 7 expected `save.schemaVersion` 1; the app writes 2 (`SAVE_SCHEMA_VERSION`, v1-to-v2 added the ladder record and tour clears). Intended change, not a regression. The spec line was already updated on main by 73245e9b7; docs/SAVE-FORMAT.md still described v1 as current.

## Proposed fix

Spec already expects 2. Update docs/SAVE-FORMAT.md (v2 section, migrate table).

## Test

`pnpm e2e -- tests/e2e/parity/golden-paths.spec.ts` (case 7).
