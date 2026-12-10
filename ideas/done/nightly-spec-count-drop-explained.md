---
status: done
added: 2026-12-10
priority: low
---

# Nightly spec count drop 380 to 377 explained

`pnpm nightly:status` warned "377 specs ran, fewer than the previous run (380)". Runs compared: 02b33d5 (2026-12-09, 380 tests, red) and
c83d951 (2026-12-10, 377 tests, pass).

## Verdict: (a) false alarm, no spec was removed or filtered by mistake

The nightly runs the `important` set (`tools/ci/e2e-nightly-set.ts`): P0/P1 files, plus open known-red files that are cheap. Measured by
running that script with each sha's `tests/e2e`, `known-red.json`, `test-tiers.json` and `e2e-durations.json` (85 files at c83d951, 87 at 02b33d5), and
`playwright test --list` at both shas. Net change is -5 + 2 = -3.

Left the set (-5 tests): both specs still exist and are P2; they were in the set only because their known-red entries were open. Both entries were
closed by 9e4cd3a60 ("Close 6 known-red entries passed by green nightly d5c4fba", status `fixed`, `closedBy` d5c4fba):

| Spec | Tests | Removed by |
| --- | --- | --- |
| `tests/e2e/pseudo3d-orbit.spec.ts` | 3 | 9e4cd3a60 (known-red entry closed; file kept) |
| `tests/e2e/tour-tile-name-size.spec.ts` | 2 | 9e4cd3a60 (known-red entry closed; file kept) |

Grew (+2 tests), both P0/P1-set files split under the 60 s limit: `arcade-floor-contrast-shots.spec.ts` (air veil split out, a4cb51ceb, +1) and
`headless-fixed-tick-shots.spec.ts` (camera shake on/off split, a4cb51ceb, +1).

The third "vanished" spec is therefore not a single file: the three is the net of -5 and +2. The many other removals in the window (combo-anchor
cases, pop-lanes S1/S3/S5a, idle-aura, move-backward: 1a50ab614, 376c1f084, e438023a9, fba658fed) are P2 files outside the important set and did
not affect the count.

## Change

The warning in `describeStatus` (`tools/ci/nightly-status.ts`, not frozen) now says a closed known-red entry also drops its file from the
important set and names the command to compare. Pinned in `tests/repo/nightly-status.test.ts`.
