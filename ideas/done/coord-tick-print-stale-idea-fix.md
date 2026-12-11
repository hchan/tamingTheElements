---
status: done
added: 2026-12-08
priority: low
sim: no
size: S
---

# coord:tick prints the stale-idea fix

## Problem

`pool:check --next` prints `stale-ideas N: ...` and a `fix: ...` line (staleIdeasLine, staleFixLine in tools/ci/pool-check-next.ts); `coord:tick` shows only the first.

## Goal

coord:tick prints one extra line `stale-ideas: N (fix: <fix line>)` when N > 0, nothing when N = 0. Test in tests/repo/coord-tick.test.ts.
