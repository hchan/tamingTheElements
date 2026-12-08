---
status: done
added: 2026-12-02
---

# Test runGates in tools/ci/fun-gates.ts

## Problem

`runGates` (tools/ci/fun-gates.ts) is the function the nightly fun gate uses to turn an Arcade fun report into per-metric verdicts and a latency verdict, yet no test calls it (`grep -rnw runGates tests` is empty). tests/repo/fun-gates.test.ts covers its helpers (`evaluateGates`, `gatesPass`, `metricValues`) but not the wiring between them, so a gate wired to always pass, or a dropped failure, would go unnoticed.

## Proposed fix

Add tests/repo/fun-gates-run-gates.test.ts. It mocks `funReport` (module mock via `vi.mock`, keeping the other exports real) so `runGates` runs on a small fake report with no real matches. Cases: all gates pass; one gate fails and is reported with its metric name and value; several fail; empty input (no pairs, no matches) fails the race gates and the latency check instead of passing silently. No source change.

## Test

`corepack pnpm exec vitest run tests/repo/fun-gates-run-gates.test.ts`. Mutation check: make one gate always pass in `evaluateGates`; the one-failing and several-failing cases must fail.
