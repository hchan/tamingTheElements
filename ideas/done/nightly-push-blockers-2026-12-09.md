---
status: done
priority: high
added: 2026-12-08
---
# Nightly push blockers diagnosis 2026-12-09
Read-only diagnosis; recorded results only, no gate or e2e run.

1. c7e7fa5 precheck (Dec 3-6). Quote, submit log: `nightly: precheck gate:commit at c7e7fa5: FAIL` x5, then `not-run (precheck failed at c7e7fa5; not submitted)`.
   Cause (from the log's gate output): `tests/repo/stop-agent-pool-hook.test.ts` failed with `SLO gate: slo-status.json is older th...` (the hook read the real, stale slo-status.json; `gate:commit: FAIL in 344 s`).
   Already fixed on main: bccb817f9 (2026-12-07 21:54) "stop-agent-pool hook tests: isolate from the real slo-status.json (nightly precheck red 5 nights)"; it is AFTER c7e7fa5 (`git merge-base --is-ancestor` says so).
   Still failing now? No: `pnpm pc:greens` row 1: `pass ea685b3 ... 2026-12-08 21:11 ... PC`; `pc:gate status`: `pass sha ea685b3 lastGreen ea685b3 STALE (main is 9f2ac38)`. (Recorded results only; a pass on ea685b3 is not a run on current HEAD.)
   Dec 7 (c7e7fa5 again) was blocked differently: report log `blocked: precheck: claude-check failed: ... not authenticated`; the user says auth is fixed.
2. Dec 8 "new reds": there were none. Report log: `nightly e2e: pass at d5c4fba (2026-12-08T07:28:41Z, 9 h old) ... 386 tests: 386 passed, 0 failed (0 known-red)`. The "had new reds" text is a wrong hard-coded message (tools/ci/nightly-push.ts:505, `tv === 'new-red' ? 'had new reds' : ...`; the branch nightly-clean-route-vs-new-reds fixes the wording). known-red.json is irrelevant here.
3. What makes a green run usable. Two separate rules:
   a) Submit target (tools/ci/nightly-target.ts:4,51): `LAST_GREEN_MAX_AGE_MS = 6 * 3_600_000`; target is the newest PC-gate green only if it is an ancestor of main and its age is <= 6 h, else main tip (then a gate:commit precheck must pass). Reason text from the log: `target d5c4fba (last-green: newest PC-gate green, fresh (49 behind))`.
   b) Clean push route (tools/ci/nightly-fix.ts:154,167 + nightly-fix-logic-schedule.ts:44-47): `notBefore = job start (02:00 local)`; `statusUsable` needs `finishedAt >= notBefore` and not older than STALE_HOURS. The full run starts 23:00 local (06:00Z) and takes ~1.5 h, so it finishes ~00:30 local, BEFORE the 02:00 job: d5c4fba finished 07:28Z, job started 09:00Z, so it was refused as not "collected by this run". Then the second-chance route runs, and `lastCleanRun(lines, tonightSha)` (nightly-push-history.ts:32,40) skips tonight's own sha by design, so it picked 396f450, already in origin/main: `NOT PUSHED: no fresh target`.
   Net: a green full run is pushable only if it finishes after 02:00; a normal 1.5 h run never does, unless the status was still pending at 02:00 (then collect rewrites it). UNVERIFIED: why Dec 8's status was not pending at 02:00 (the watch job `nightly:watch` probably collected it earlier; no log line proves it). Earlier pushes (Nov 21-Dec 2) may have worked because runs were longer or still pending.
   Satisfiable tonight? Not via the clean route unless the run finishes after 02:00. Submit side is fine: `pc:greens` shows newest green age 0.6 h, `missed gate slots: 0`.
4. Smallest repo-side fix: make notBefore mean "this night's run" rather than "after job start", e.g. accept a status whose startedAt is after the previous 23:00 submit slot (or finishedAt >= job start minus 12 h) in statusUsable's caller in tools/ci/nightly-fix.ts. It changes push policy and needs a failing-first test; filed as idea ideas/brainstorm/nightly-clean-route-finished-before-job.md (high), not made here. The wording fix is the coordinator's queued branch (tools/ci/nightly-push.ts untouched).
