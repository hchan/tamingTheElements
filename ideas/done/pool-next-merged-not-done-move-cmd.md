---
status: done
added: 2026-12-02
---
# pool:check --next: print a ready-to-run idea:move line for merged-but-unmoved ideas

## Problem

`pool:check --next` prints `<slug>: merged but idea not moved to done (<sha> Merge ...)` (tools/ci/pool-check.ts:531) but gives no fix,
so the coordinator hand-writes an `idea:move` brief each time (3 such lines at 06:27 on 2026-12-02).

## Proposed fix

After those lines print one line `fix: corepack pnpm -s idea:move <slug1> done && corepack pnpm -s idea:move <slug2> done ...`, only for the
slugs in that state (nothing when none). Pure formatting function `staleFixLine` in tools/ci/pool-check-next.ts; no exit-code or other output change.

## Test

tests/repo/pool-next-stale-fix-line.test.ts: unit test of `staleFixLine` (none, one, several slugs) and the CLI placing it right after the per-slug lines.
