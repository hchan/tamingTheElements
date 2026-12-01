---
status: done
added: 2026-11-30
size: S
sim: no
---
# Nightly 23:00 e2e tests the newest PC-gate green sha, not main's tip

Owner, 2026-11-30: "maybe the 11pm shouldn't use tip of main, but the most recent commit in main that passed the gate".

Why: a red tip at 23:00 makes the precheck fail and the whole night is lost (NOT PUSHED, 2026-11-29 and nearly 2026-11-30). The PC gate already ran `gate:commit` on `lastGreenSha`, so the Mac precheck is redundant for it.

## Change
- `tools/ci/nightly-e2e.ts` submit: target = `pc:gate` status `lastGreenSha` when it is an ancestor of main and within a freshness guard (proposal: at most 24 h old and at most 60 commits behind main); skip the Mac precheck for it. Otherwise fall back to today's tip + precheck.
- Record the tested sha in the run record (`fromNightly`) so the 02:00 push pushes exactly that sha (it already pushes a tested sha T, not the tip).
- Fix loop: fixes land on main's tip; its re-test runs on the tip, not on the tested sha. Pin with a test.

## Tests
- tip red, lastGreen fresh -> submits lastGreen, no precheck.
- lastGreen stale -> tip + precheck (today's behaviour).
- lastGreen not an ancestor of main -> tip + precheck.

## Docs
docs/OPTIMISTIC-CI.md#cadence row for 23:00.

## Skip an unchanged night (owner, 2026-11-30)
If the chosen sha equals the sha the previous night's full e2e already tested (read from the newest `e2e-nightly` PcRun record or nightly-status.json), submit nothing: log `nightly: skip, <sha> already tested <date> (<result>)` and write a `skipped` run record so the overdue alarm (pc-channel-overdue) does not fire. The 02:00 push still runs on the previous result if it was green or known-red only. Test: same sha as last night -> no submit, skip record written; different sha -> submit.
