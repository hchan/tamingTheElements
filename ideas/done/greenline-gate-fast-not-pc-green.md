---
status: done
added: 2026-12-02
---

# pipeline:table counts gate:fast passes as a PC green

## Problem
`pipelineFrom` in tools/ci/commit-pipeline.ts fed `newestGreen` (tools/ci/pc-greens.ts:108, via `isGate` at :56 which accepts `gate` and `gate-fast`) the whole ledger, so a PC `gate-fast` pass became "newest PC green" and the gate column printed `pass` for it. Only the cheap gate ran, so the table could show a sha as gate-green without gate:commit. Confirmed by code reading.

## Proposed fix
In commit-pipeline.ts only: compute `newestGreen` from `kind === 'gate'` rows, and print `fast-pass` for a passing `gate-fast` row. `newestGreen` itself stays unchanged because nightly-e2e.ts (frozen) uses it for the nightly target; whether that should also require a full gate is a follow-up.

## Test
tests/repo/commit-pipeline.test.ts: a gate-fast ok is not a green in greenLine; pipelineFrom shows `fast-pass` and keeps the older full green as newest.
