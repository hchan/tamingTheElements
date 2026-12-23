---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# mq-add refuses what the cheap timeout guards would fail

Three merge-queue merges were reset (rc 21, about 14 min of post-merge repo tests each) by `tests/repo/no-low-test-timeouts.test.ts`, `test-timeout-floor.test.ts` and `spawn-timeout-guard.test.ts`. `mq-add-guard.ts checks` now scans the branch's changed `*.test.ts` files with the same logic (shared in `tools/ci/timeout-guard-scan.ts`, imported by the three tests) and refuses (exit 78) with `file:line rule`.

## Files

`tools/ci/mq-add-guard.ts`, `tools/ci/timeout-guard-scan.ts`, `tests/repo/no-low-test-timeouts.test.ts`, `tests/repo/test-timeout-floor.test.ts`, `tests/repo/spawn-timeout-guard.test.ts`, `tests/repo/mq-add-timeout-guard.test.ts`.

## Outcome

Done: `mq-add-guard.ts checks` refuses (exit 78) a branch whose changed test files break the three guards, printing `file:line rule`. Test: `tests/repo/mq-add-timeout-guard.test.ts`. Note: `tests/repo/spawn-timeout-guard.test.ts` is red on main for `mq-runner-rc8-retry.test.ts` (3 untimed spawnSync), not fixed here.
