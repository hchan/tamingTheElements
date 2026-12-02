---
status: done
added: 2026-12-01
---

# Nightly e2e runs only the important spec set (about 2 h)

## Problem

The nightly full e2e run takes about 6100 s of recorded spec time; the owner wants about 2 h with only important tests.

## Proposed fix

S1: `tools/ci/e2e-nightly-set.ts` + `e2e-nightly-set.json` define `important` (P0/P1 files, cheap open known-red files, plus extra, minus exclude) and `rest`; CLI `tsx tools/ci/e2e-nightly-set.ts important|rest`. Later slices wire the nightly job to run `important` and `rest` separately.

## Test

tests/repo/e2e-nightly-set.test.ts: P0 and @smoke files included, no overlap, full cover, unique path filters, budget 4800 s.
