---
status: done
added: 2026-11-30
size: S
sim: no
---
# e2e result contract (tools/ci/e2e-result.ts)

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
New pure module: E2E_EXITS record code -> {name, verdict (Verdict from tools/ci/result.ts), builderNext, coordNext}; E2eResult {code, verdict, runSha, headSha, machine 'pc'|'mac', lane, failing string[] (file:line), flaky, knownRed, next}; classify(code). Codes per the failure-path table (0,1,2,3,89,92,93,94,95,96,97,98,124,130,255, plus a new run-sha-mismatch code). Builds on result.ts and evidence.ts (rearch slice 5a).

## Files
tools/ci/e2e-result.ts (new), tests/repo/e2e-result.test.ts (new)

## Test that fails without the change
classify(94) returns verdict not-run with the stop-and-report next step; the module does not exist today.

## Acceptance
Test passes; module is pure (no fs, no Date). `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
None. Wave A. Must merge before e2e-router-writes-result, e2e-exit-table-doc-test, builder-result-e2e-json, pc-gate-notify-e2e-result.

## Parallel
Parallel with pc-gate-hourly-cadence and docs-cadence-table-optimistic-ci.
