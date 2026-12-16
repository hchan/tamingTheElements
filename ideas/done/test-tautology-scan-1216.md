---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Test tautology scan (static, no mutation)

Scope: tests/repo and src/**/*.test.ts (not src/core, not tests/e2e). Patterns: `expect(true)`, lone `toBeDefined`, tests without expect, unlinked `it.skip`/`it.todo`, always-truthy `toBeTruthy`, expected value built by the code under test. About 40 hits read; no `expect(true)`, no `toBeTruthy`, no `it.todo`; every `it.skip` is a conditional `skipIf` (oracle, python, jq) or a string fixture inside a test of the skip detector.

## Strengthened

| file:line | problem | fix |
|---|---|---|
| tests/repo/merge-queue-args.test.ts:60 | `typeof EXIT_HEAD_NOT_MAIN` is `number`: true for any value | asserts the literal 11 |
| tests/repo/frame-trace-heal.test.ts:14 | `traceTable()` compared with itself: an empty table passes | also needs more than 10 rows and no `void` key |
| src/game/app/gem-powerups.test.ts:26 | `typeof k === 'number'` | asserts `k` equals the loop index (rng 0 picks the lowest unused kind) |
| src/game/app/board-run.test.ts:58 | corner-piece save only `toBeDefined` | checks one piece, id 0, at the last corner |
| src/game/app/board-probe.test.ts:8 | one seed, `toBeDefined` | seeds 1 to 8, each must find a contest |
| src/game/app/board-demo-points.test.ts:19 | same seed compared with itself | compared with core `powerPointsFor(5)` and length 6 |
| tests/repo/pc-gate-stale.test.ts:69 | "no hint" was only a `not.toContain`; empty output passes | also requires the status output to contain `red` |
| tests/repo/nightly-push-dry-status.test.ts:54 | four "not WOULD PUSH" tests pass on empty output | `notPushed` also requires non-empty output |

## Unfixed hits

- src/game/app/board-cursor.test.ts:90 `toBeDefined` before `isLegalMove` (harmless: next line fails on undefined).
- src/game/app/*.dom.test.ts `querySelector(...).not.toBeNull()` (about 40): existence-only, usually followed by content checks; not worth a sweep.
- canvas-label.dom.test.ts:16, game-handle.test.ts:28, tutorial-avoid.dom.test.ts:51: `not.toThrow()` on a documented no-op with nothing observable.
- tests/repo/pc-job.test.ts:35: only `bash -n` validity of rendered scripts (the next test checks content).
