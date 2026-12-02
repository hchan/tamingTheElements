---
status: done
added: 2026-12-02
---

# Test tornCount and openKey in tools/ci/red-inbox.ts

## Problem

`tornCount` and `openKey` in `tools/ci/red-inbox.ts` have no direct test (`grep -w` finds neither in tests/). Owner rule: a silent detection path counts as red. If `tornCount` skipped invalid lines, a corrupt inbox would look clean; if `openKey` stopped deduplicating by key, one alarm would open many rows.

## Proposed fix

Add tests/repo/red-inbox-torn-open-key.test.ts against a real inbox file in a directory under `.scratch/` (no system temp dir). No source change.

## Test

- tornCount counts torn JSON, non-object JSON and rows without a string key; valid rows are not counted; a missing or empty file gives 0.
- openKey writes a row for a new key, returns false for the same key (no second row), returns true for a different key, and re-opens after closeKey.
- Mutation: make tornCount skip invalid lines or drop the key from the openKey dedupe; the matching case fails.
