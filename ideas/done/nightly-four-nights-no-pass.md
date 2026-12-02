---
status: done
added: 2026-12-01
sim: no
size: S
---

# Nightly: four nights in a row without a passing run (11-28 .. 12-01), per-night cause

Trigger: `pnpm slo:check` printed "SLO ESCALATE nightly x4: 4 night(s) in a row without a passing run (last pass 2026-11-27)". `pnpm e2e:runs --n 8 --json` says `consecutiveNonPass: 6`, `newestNotRunReason: "PC job lost"`. Last pass: 396f450 (2026-11-27 16:46Z, 551 tests, 0 failed).

## Per-night table

| night | run (start Z) | sha | class | evidence |
| --- | --- | --- | --- | --- |
| 11-28 | 06:00 | 3131139 | red, NEW reds (15, 0 known-red) | `nightly e2e: RED at 3131139: 15 failed, 15 not recorded as known-red`; 8 online-result tests plus help-controls, hero-unselect, keyboard, picker-bar, responsive, roster24-shot (ouroth), tour-tile-name-size. Fix loop: `blocked: claude failed (exit 1); stopping, nothing is recorded` |
| 11-28 (eve) | 18:20 | 8057dd3 | red, NEW reds (13 failed, 5 unrecorded) | a11y (menus with a chapter-3 save), arcade-tag picker, arena-smoke, battle-teardown, parity/golden-paths 9b, plus the same 8 online-result tests |
| 11-29 | 06:00 | c4cabb0 | red, NEW reds (2 unrecorded) | responsive "menu, help, garrison and battle fit the viewport", weather-d5-help "Help lists the Sky lesson without banned words". nightly-fix-status: `blockers: ["could not prepare the fix worktree"]`, state `red-unfixed` |
| 11-30 | 06:00 | e580ded | not-run, precheck gate:commit FAILED (not submitted) | `nightly e2e: not-run (precheck failed at e580ded; not submitted)`; failing: `tests/repo/pc-snapshot.test.ts > planSource > rejects unsafe ids` (`Command failed: git push -q origin main`) plus 12 `tests/repo/worktree-prune.test.ts` fixtures (`expected true to be false`) |
| 12-01 | 06:00 | ef42853 | not-run, precheck gate:commit FAILED (not submitted) | `precheck gate:commit at ef42853: FAIL`, 13 worktree-prune fixtures only; `nightly push: not pushed: fix loop ended without a status and no clean run could be pushed` |
| 12-01 (eve rerun) | 17:44 | da3c59a | not-run, INFRA (PC down mid-run) | precheck `pass`; `nightly e2e: not-run (PC job lost)`, exit 93, `died before report: no Playwright JSON report was written`; nightly-watch.log: `Host is down`, `Operation timed out`, `client_loop: send disconnect: Broken pipe`, `job ...: failed`; free RAM 425 MB at death; last log line was test 200 of ~556 after 2h23m |

Counts: new-red e2e 3 runs (2 nights), precheck-red not-run 2 nights, infra 1 run. No night was "red with recorded known-reds only".

## Single most common cause

Not-run because the 23:00 / 06:00 precheck `gate:commit` was red on repo tests that only failed inside the nightly worktree (`.scratch/nightly-wt`): 2 of 4 nights (11-30, 12-01). Causes, both ALREADY FIXED on main:
- worktree-prune fixtures: the absolute path matched `PROTECTED_RE` (`nightly-wt`), so every fixture was protected; fixed by de4e78d5d (repo-relative `protectPath`, 2026-11-30 23:46 -0700, 47 min after ef42853 was tested). Closed in ideas/done/nightly-precheck-worktree-prune-red.md and nightly-precheck-worktree-prune-nested-wt.md.
- pc-snapshot `rejects unsafe ids` ran `git push -q origin main` through an ambient `GIT_*` env; fixed by 4f2deba5c (2026-11-28 21:43 -0700).
The retry mechanism for a failed precheck already exists (`tools/ci/nightly-precheck-retry.ts`, launchd 00:15 and 01:15). The evening 12-01 rerun at da3c59a passed its precheck, so the repo-test cause is gone.

No code edit made by this WP: the remaining causes are (a) the PC going down (infra, not repo code), (b) real e2e reds tracked by their own ideas, (c) the fix loop's own failures, which live in files off limits tonight (tools/ci/nightly-e2e.ts, nightly-rest.ts, nightly-push*, known-red.json).

## Fix proposals (off-limits files, NOT edited)

1. `tools/ci/nightly-e2e.ts` (submit, near the `precheck failed at` branch, lines 147-148): after a failed precheck, name the failing test files in the not-run `reason` (e.g. `precheck failed at ef42853: tests/repo/worktree-prune.test.ts (13)`), so `e2e:runs` and the SLO line show the cause without reading nightly.log. Test: tests/repo/nightly-e2e*.test.ts, a precheck stub failing one file; expect the reason to contain the file name; fails today (reason is the fixed string).
2. `tools/ci/nightly-e2e.ts` / watch: when the PC job is lost (exit 93, `Host is down`) and the PC returns within the night, resubmit once automatically (`next: resubmit` is already written to pc-runs.jsonl with verdict `infra-lost`, nothing consumes it for the nightly kind). Test: a collect with verdict infra-lost and `probe=up` yields a submit.
3. `tools/ci/known-red.json`: the 11-28/29 reds were never recorded as known-red (0 known-red in the status), so each stayed "unrecorded" and blocked the push logic; recording is blocked tonight, see per-spec briefs below, most already fixed on main by their own ideas (online-result: 4347911ed, 9b580b6d2, 7c6a62bfd; picker-bar: 68942a996, 960a3d308; weather-d5-help moved to dom in f549eb48b).
4. nightly-fix failures: `claude failed (exit 1)` (11-28) and `could not prepare the fix worktree` (11-29) are tracked in ideas/done/nightly-fix-could-not-prepare-fix-worktree.md and nightly-fix-worktree-prep*.md (already filed); no new item.

## Briefs for reds not yet verified green on main

## nightly-rerun-responsive-tour-tile-1129
files: tests/e2e/responsive.spec.ts, tests/e2e/tour-tile-name-size.spec.ts
goal: rerun both on the PC at main HEAD; if red, fix the layout assert at 1280x720 (responsive.spec.ts:117 fit assert; tour-tile-name-size.spec.ts:21 screenshot step) or record known-red
test: corepack pnpm e2e -- tests/e2e/responsive.spec.ts tests/e2e/tour-tile-name-size.spec.ts
acceptance: both green on the PC, `e2e ran on:` line quoted

## nightly-rerun-help-hero-keyboard-1128
files: tests/e2e/help-controls.spec.ts, tests/e2e/hero-unselect.spec.ts, tests/e2e/keyboard.spec.ts
goal: rerun the three at main HEAD (help chips row, World Tour tile names unclipped, no keyboard trap on #help); fix or record the ones still red
test: corepack pnpm e2e -- tests/e2e/help-controls.spec.ts tests/e2e/hero-unselect.spec.ts tests/e2e/keyboard.spec.ts
acceptance: all green on the PC

## nightly-rerun-roster24-ouroth-1128
files: tests/e2e/roster24-shot.spec.ts
goal: the ouroth wyrm-coil cast shots test hit `Test timeout of 60000ms exceeded` (flaky-on-retry); rerun with repeat-each 3, raise the timeout or trim the shots if it is only slow
test: corepack pnpm e2e -- tests/e2e/roster24-shot.spec.ts
acceptance: 3/3 green on the PC

## nightly-rerun-a11y-arcade-tag-arena-1128
files: tests/e2e/a11y.spec.ts, tests/e2e/arcade-tag.spec.ts, tests/e2e/arena-smoke.spec.ts, tests/e2e/battle-teardown.spec.ts, tests/e2e/parity/golden-paths.spec.ts
goal: five specs failed only in the 11-28 evening run (8057dd3); rerun at main HEAD, fix or record whichever is still red
test: corepack pnpm e2e -- tests/e2e/a11y.spec.ts tests/e2e/arcade-tag.spec.ts tests/e2e/arena-smoke.spec.ts tests/e2e/battle-teardown.spec.ts tests/e2e/parity/golden-paths.spec.ts
acceptance: all green on the PC or each red has a known-red record

Progress 2026-12-01: still open: fix proposals 1-3 (precheck reason names failing files, resubmit on infra-lost, known-red records) and the four rerun briefs are not delivered (merge 55e4c600c is diagnosis only).
Resolved by 55e4c600c.
## Progress (nightly-pc-job-lost-resubmit)
- Proposal 2: decision helper built in tools/ci/nightly-resubmit.ts; call-site wiring in nightly-e2e.ts is blocked-by after 02:00 push (see ideas/brainstorm/nightly-pc-job-lost-resubmit.md).
OPEN: fix proposals 1 (name failing test files in the precheck-failed not-run reason, tools/ci/nightly-e2e.ts) and 2 (resubmit once when a PC job is lost and the PC returns) are not built and have no idea files of their own; the merge 55e4c600c only delivered the diagnosis. The per-spec rerun briefs are also unlaunched.
