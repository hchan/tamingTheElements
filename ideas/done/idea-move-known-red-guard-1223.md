---
status: done
priority: low
added: 2026-12-23
sim: no
size: S
---

# idea:move refuses to move an idea to done while tools/ci/known-red.json links it

## Problem

`pnpm idea:move <slug> done` moved an idea that an open record in tools/ci/known-red.json links; the merge then failed tests/repo/known-red-ideas-exist.test.ts (rc 85).

## Proposed fix

`openKnownRedLinking` (tools/ci/known-red.ts) finds the open record; `planMove` throws on a done target, so the CLI prints one stderr line and exits 2. `pool:check --next` leaves such slugs out of the stale-ideas fix hint.

## Test

tests/repo/idea-move-known-red-guard.test.ts.

## Outcome

Done: tests/repo/idea-move-known-red-guard.test.ts (fails on old main: planMove ignores known-red).
