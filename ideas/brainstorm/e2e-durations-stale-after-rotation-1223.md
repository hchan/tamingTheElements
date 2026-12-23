---
status: idea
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
