---
status: done
priority: medium
added: 2026-12-23
---

# e2e-durations.json still lists pre-trim costs for rotated specs

## Problem

hero-facing-sweep.spec.ts is recorded as 1021 s over 25 tests, but the spec now runs at most 5 hero tests plus a sheet (about 45 s on the PC, measured 2026-12-23, router job raw-20261223-220303-short-b7c513). Trim work that ranks specs by this file picks specs that are already trimmed.

## Proposed fix

Find why the restamp kept the old numbers (the run sha 1692962 contains the rotation commit 21f278f8a) and restamp from a run that has the current counts; add a check that `tests` in the file is not above the spec's source test count.

## Test

A tests/repo test comparing per-spec `tests` to a static count of `test(` calls where a loop is absent.

## Outcome

Cause: the nightly restamp is merge-only (only specs that ran change) and `--sync-src` stamped only `srcTests`, so specs trimmed or rotated after run 1692962 kept their pre-trim `sec` and `tests`. Fixed: `rescaleTrimmed` (tools/ci/e2e-durations.ts, run by `--sync-src`) scales sec and tests of loop-free specs whose recorded tests exceed the static count; six rows rescaled, hero-facing-sweep (1021 s to 45 s) and ability-fx (426 s to 50 s) set by hand from the 2026-12-23 PC measurements (loop/rotation specs, estimate until the next full run). Test: tests/repo/e2e-durations-counts.test.ts (fails on the old file with six rows).
