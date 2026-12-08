---
status: done
added: 2026-12-02
sim: no (tests/repo only)
---

# Test flakySpecs (tools/ci/flake-idea.ts)

## Problem

`flakySpecs(nights)` decides which specs get an auto-filed `flaky-*` idea (under 90% pass rate on each of the last 3 nights). It is only exercised indirectly through `fileFlakyIdeas`; ordering, the streak length, a zero-runs night and an all-fail spec are not pinned. It also labels a spec that failed every run (0 passes) as flaky, so a real red becomes a "flaky" idea (see follow-up `flaky-specs-real-red-labelled-flaky`).

## Proposed fix

Add `tests/repo/flake-idea-flaky-specs.test.ts` that calls the pure `flakySpecs` with in-memory `Nights` (no disk): under-90% streak flagged, 90% and above excluded, fewer than 3 nights excluded, a clean night in the window excluded, empty input, ordering by spec name, only the last 3 nights returned. The all-fail case is pinned as `it.fails` tagged `// KNOWN-BUG:flaky-specs-real-red-labelled-flaky`.

## Test

`corepack pnpm exec vitest run tests/repo/flake-idea-flaky-specs.test.ts`; mutation: drop the rate check or the streak check and the matching cases fail.
