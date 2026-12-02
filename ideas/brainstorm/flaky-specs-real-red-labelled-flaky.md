---
status: idea
added: 2026-12-02
sim: no (tools/ci/flake-idea.ts)
---

# flakySpecs files a real red (0 passes every night) as a flaky idea

## Problem

`flakySpecs` in tools/ci/flake-idea.ts flags every spec whose last 3 nights are each under 90%, including nights with 0 passes. A spec that fails every run is a real red, not a flake; labelling it flaky sends it down the flake loop instead of the red-fix path and can hide it. Found while writing tests/repo/flake-idea-flaky-specs.test.ts (pinned there as `it.fails`, `KNOWN-BUG:flaky-specs-real-red-labelled-flaky`).

## Proposed fix

Require at least one pass in the window (for example `last.some((n) => n.passes > 0)`), or exclude nights with 0 passes, and let the red-spec path report all-fail specs. Then flip the `it.fails` to `it`.

## Test

The `it.fails` case in tests/repo/flake-idea-flaky-specs.test.ts becomes a normal `it`; it fails without the change.
