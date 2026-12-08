---
status: done
added: 2026-11-29
---

# Merge queue triggers the PC unit run after a red-fix merge

## Goal

After a merge whose subject or idea file marks a PC-gate red fix, auto-submit the PC unit run for the merged sha (the `pc:gate tick` path), so the "verified on main" re-run does not wait for the next coordinator tick.

## Files

- `tools/ci/merge-queue.ts`, `tools/ci/merge-queue-pure.ts` (marker detection, pure and testable)
- `tools/ci/pc-gate.ts`, `tools/ci/pc-gate-logic.ts` (a submit-for-sha entry point if none exists)
- `tests/repo/` merge-queue and pc-gate tests

## Acceptance

- A pure test: a red-fix subject/marker yields a "submit PC run" decision; an ordinary merge does not.
- The trigger is fire-and-forget (no wait), skipped under a PC gate freeze or when a run for that sha already exists, and its failure never fails the merge.

Done: merged on main as bea740092 Merge Merge merge queue triggers PC run after red-fix (merge-queue-trigger-pc-run-after-red-fix).
