---
status: done
added: 2026-12-11
priority: high
sim: no
---

# Nightly push keeps testing a stale PC green that fails lint itself

Measured 2026-12-11 (coordinator):

- `nightly-push-status.json` failed the nights of 2026-12-10T09:01:20Z and 2026-12-11T09:00:36Z with the same blocker text, "gate:commit failed on the tested commit".
- Both runs tested `c83d951` (newest PC green, now over 2 days old, 1206 commits behind main) in `.scratch/nightly-wt`. `gate:commit` failed in 2 s on lint: `no-floating-promises` in `src/game/audio/arcade-audio-cues.test.ts:41` and `arcade-audio-testkit.ts:82`.
- Both files lint clean on current main (eslint exit 0 at `00fd2d0c9`), so a fix merged in between, but the nightly never sees it: its target is the PC green sha, and no newer PC green exists (the hourly gate job has been running or skipped since 17:04 UTC).
- Result: origin/main has not moved since 2026-12-02, 4437 commits behind.

Cause: the nightly target is pinned to a stale PC green that is red under the nightly's own gate:commit; fixes on main cannot reach it.

Proposal (S, test first):

1. When the nightly gate:commit fails on the PC-green sha and main is ahead, record `stale-target` and retry once on the newest main commit that passes `gate:fast` (never push an untested sha), or fail loudly naming the lint rule instead of the generic text.
2. Test: a fixture with a red target sha and a fixed main must not repeat the identical blocker text.
3. Also: why the PC gate has produced no green since `c83d951` (one submit per clock hour, a long-running job).

## Progress

Item 3 measured 2026-12-11 (read-only; tte-gate rows under the git common dir, `pc-gate-history.jsonl`, `pc-runs.jsonl`, `pc-gate.log`, `nightly-push-status.json`, `nightly-history.jsonl`, `~/Library/Logs/dev.tte.nightly-e2e-submit.log`).

**The premise is wrong: the PC gate has given greens since `c83d951`.** `c83d951` went green on the PC at 2026-12-10T05:10Z (job `20261210-050430`). Greens after it: `f360da86a` (12-11 03:59Z), `401ebbf60` (04:47Z), `0d7b22a18` (14:35Z), `f93218534` (15:16Z), `dbb50229b` (16:18Z), `00fd2d0c9` (17:47Z, `pc-gate-status.json` state pass, lastGreenSha `00fd2d0c9`, freeze off). `pc:greens` could not run in this worktree (`tsx: command not found`); the table is from `pc-gate-history.jsonl` (pendingSince to the final row's updatedAt).

Last 10 submits (all ran on the PC and finished; none skipped or hung):

| sha | verdict | duration |
|---|---|---|
| aca472f46 | red (test) | 5.5 min |
| 401ebbf60 | pass | 6.7 min |
| b18d20786 | red (test) | 5.1 min |
| aae17e172 | red (test) | 6.1 min |
| 0d7b22a18 | pass | 5.1 min |
| e300a7ab2 | red (test) | 5.1 min |
| f93218534 | pass | 6.3 min |
| dbb50229b | pass | 9.9 min |
| 00fd2d0c9 | red (test), first run 17:04Z | 16.4 min |
| 00fd2d0c9 | pass, rerun 17:38Z | 8.7 min |

Skips are by design, not failures: `pc-gate.log` lines `skip (nightly window 22:30-07:00)` (local time) cover 12-11T05:30Z-14:00Z, so the last submit before the gap was `401ebbf60` (04:41Z) and the next at 14:04Z (9 h gap in the history). One `not-run` row exists (`9ad89c3e8`, "pending older than 60 min", 12-11).

**Actual cause of the two failed pushes: the nightly e2e did not run on the fresh green, so the push fell back to the last e2e-passed sha.**
- `dev.tte.nightly-e2e-submit.log`: the 12-10 23:00 local run chose `c83d951` (newest PC green, 52 behind) and submitted; its e2e passed (`nightly-history.jsonl`, 12-10T07:31Z, 377/377). The 12-11 23:00 local run (06:00Z) chose `401ebbf` (fresh, 0 behind) and logged `nightly: not-run (submit failed)`; `nightly-status.json` has state `not-run`, exit 94 (PC unreachable per `tools/ci/e2e-route.ts:16`), reason `submit failed`, finished 14 s after start.
- The `submit-retry1/2` jobs (00:15, 01:15 local) only run the precheck retry (`precheck retry: main unchanged, skip`); nothing re-submits the e2e after exit 94.
- `nightly-push-status.json` (12-11T09:00Z) then tested `c83d951`, the newest sha with a passing nightly e2e, 393 first-parent commits behind main; `gate:commit --full` lint failed in 2 s on `arcade-audio-cues.test.ts:41` and `arcade-audio-testkit.ts:82`. Its `pcGate` block says `pcSha 401ebbf`, `shaMatch none`, label `no-pc-verdict`: the PC verdict was for another sha. The PC gate had passed `c83d951` because its lint covers changed files only (unverified detail; the rule is in `CLAUDE.md`), while the nightly runs the full lint.
- So "no green since `c83d951`" was really "no nightly e2e green since `c83d951`", caused by one PC-unreachable submit at 23:00 with no re-submit, plus the quiet window that stops PC gate submits until 07:00.

Items 1 and 2 (stale-target retry on the tip) already cover the push; the remaining gap, the missing e2e re-submit after exit 94, is covered by 2aa5ce3ea ("Record submit failure exit and retry a failed nightly submit once", `tools/ci/nightly-resubmit.ts` `isSubmitFailed`); no separate idea is filed.

**Progress (push-slots-forecast, 2026-12-11 midday):** forecast in `.scratch/push-slots-forecast.md`. Slot 23 will NOT push tonight: with the PC gate red the 23:00 target is the last PC green with no Mac precheck, so no `nightly-precheck.json` row is written tonight (the file is from 12-07), `attempt23` waits up to 100 min then fails at push-slot.ts:90, and even with a row line 93 needs pc-gate-status.sha equal to the precheck sha, which the 22:30-07:00 window skip makes unreachable. Slots 02 and 05 can push (02:00 `pushCleanNight` of 00fd2d0 if tonight's e2e and the Mac full gate:commit pass; 05:00 pushes main's tip or the PC-green second chance); the code never consults freeze, contrary to the cadence doc. Only one 23:00 submit failed (12-10 local, exit 94, PC unreachable about 10 min); it can recur, and since 2aa5ce3ea the 00:15/01:15 submit-retry resubmits. Smallest fix: `attempt23` falls back to the newest PC green (descendant of origin/main, ancestor of main, at most 48 h old) via a new pure `tools/ci/push-slot-pick.ts` with `tests/repo/push-slot-pick.test.ts`, and skips the precheck wait when a candidate exists.

Result (2026-12-11): done; items 1-3 built (ebde75fef, 908086daf), e2e re-submit covered by 2aa5ce3ea.
