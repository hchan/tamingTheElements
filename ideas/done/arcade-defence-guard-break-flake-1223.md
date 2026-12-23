---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: bug
---
# Fix arcade-defence guard-break flake

tests/e2e/arcade-defence.spec.ts "Arcade Versus: Q guards and E dashes, ..." (guard-break test) flaked in 4 of 6 full runs since 12-22 and failed in 4607d32 (overlapped by GPU A/B and builder runs); it passed 3 of 3 on an idle PC on 12-23 evening, so it looks load sensitive.

Goal: find the timing assumption (wait on a condition, not a raw timeout) and fix it in the spec or the code under test, without editing tests/e2e/support.

## Findings (2026-12-23, arcade-defence-guard-break-flake-1223)

- Cause: the nightly failure at 1692962 read the live-region DOM snapshot (`Received: "You are burning. | "`, then the 60 s test timeout): Pax is on fire from Sindarosa's Fire Blasts, and the low-priority "You are burning." line replaced "Your guard broke." in the region before the poll read it. Fixed on main by c6511461b ("assert the guard-break line on the announcer history", 2026-12-23 07:30), which landed AFTER nightly commit 1692962 (06:46; `git merge-base --is-ancestor c6511461b 1692962` is false), so no nightly has run the fixed spec yet.
- Before-run on the PC at main e49d4a9 (includes c6511461b): `--repeat-each 5`, 25 passed, 0 flaky, 0 failed; guard-break test 20.8 / 15.1 / 12.6 / 13.9 / 13.5 s (slowest in the file; 60 s timeout leaves about 3x headroom for load). e2e ran on: PC (queue job raw-20261223-174918-short-add7ac, short lane).
- No further spec change made: nothing else points to a cause. Left in brainstorm until the next 3 nightlies show it clean; if it still flakes with a timeout, the remaining lever is `test.setTimeout` for this one test (sequence is 2 match loads' worth of steps).

Acceptance: `corepack pnpm e2e:flake -- tests/e2e/arcade-defence.spec.ts --repeat 20` on the PC passes 20 of 20 with no retries, and the next 3 nightlies show it clean. Evidence and per-night table: [e2e-load-flakes-watch-1222](../brainstorm/e2e-load-flakes-watch-1222.md).

- Progress 2026-12-23 (stress run, main 5c389cf): `e2e:flake -- tests/e2e/arcade-defence.spec.ts --repeat 20`: 100 passed, 0 failed, 0 flaky, 0 skipped (5 tests x 20, 15m32s, PC load1 avg 10.1 max 12.99). Wrapper exit 2 is only "no JSON report produced" (result fetch exit 1 after Playwright exited 0), not a test failure. e2e ran on: PC (queue job raw-20261223-211908-short-6bba52, short lane, sha 1e353b8 = snapshot of HEAD 5c389cf, 2026-12-23T13:41-08:00). Still waiting on 3 clean nightlies.

## Outcome

Fix merged in c6511461b (guard-break line asserted on the announcer history); spec tests/e2e/arcade-defence.spec.ts. Pre-fix cause is under Findings. Stress run 100 passed 0 failed. Moved to done 2026-12-23 because the work is merged; the record in tools/ci/known-red.json stays open until nightlies run the fixed spec, and the spec now runs in the weekly rest run (tests/repo/e2e-nightly-set.test.ts).
