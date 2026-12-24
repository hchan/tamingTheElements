---
status: done
priority: low
added: 2026-12-23
---

# coord:tick prints a partial summary when a step is slow

## Outcome

Done; test: tests/repo/coord-tick-stream.test.ts.

## Problem

coord:tick prints a partial summary when a step is slow

## Proposed fix

coord:tick now runs its nine slow steps through tools/ci/coord-tick-stream.ts: each step has its own 45 s limit and prints one line the moment it finishes (`<step>: timeout after Ns` for a hung one), then tick() runs on the cached results.

## Test

tests/repo/coord-tick-stream.test.ts: a never-resolving step; earlier lines are emitted, the hung step reports a timeout, total stays bounded.
