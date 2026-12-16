---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 12

Scope: tests/repo (tests/lint and tests/sim had no hit), skipping files touched by queued scan/probe branches.

| file | fix |
|---|---|
| tests/repo/visual-run-modes.test.ts | every visual mode has a non-empty args array, not just defined |
| tests/repo/pc-decide-lane-hold-direct.test.ts | below-cap hold is a wait decision, not just defined |
| tests/repo/pc-snapshot.test.ts | bundle is a path that exists |
| tests/repo/nightly-e2e-helpers.test.ts | free RAM is bounded by total RAM, disk is sane (unit check) |
| tests/repo/nightly-watch-consts.test.ts | constants are positive integers |
