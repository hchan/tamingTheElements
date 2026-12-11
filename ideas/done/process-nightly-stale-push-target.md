---
status: done
added: 2026-12-11
sim: no
priority: high
---

# Nightly push keeps retrying a stale green sha that cannot pass gate:commit

Measured (nightly-push-status.json, collect log): nights 2026-12-10T09:01:20Z and 2026-12-11T09:00:36Z both failed with "gate:commit failed on the tested commit".

- Tonight's full e2e at `401ebbf` did not run ("nightly not-run: submit failed", `tools/ci/nightly-e2e.ts` line 175, router rc or no job id; cause not yet read from the router output).
- The push "second chance" then fell back to the last green full run `c83d951` (99 h old, 393 first-parent commits behind main, 1172 untested commits). Its `gate:commit` fails at lint: two `no-floating-promises` errors in `src/game/audio/arcade-audio-cues.test.ts:41` and `arcade-audio-testkit.ts:82`. Those errors are already fixed on main, so retrying that sha can never pass.
- Main is 4403 commits ahead of origin/main (origin last moved 2026-12-02).

## Proposal

1. S: find why the 401ebbf nightly submit failed (router output, PC state) and record it; fix if it is a code or config fault.
2. S: when the second-chance sha fails `gate:commit` only on reds main already fixed, the push job must pick a fresher PC-green sha (or the newest main sha with a PC green) instead of repeating the stale one; add a test that fails without it.
3. S: nightly status should say "stale target, fix on main" rather than "gate:commit failed on the tested commit" when the failing sha is behind main (the `nightly:status` line already hints at this).

No sim files. Never push by hand; the 02:00 job pushes.

## Done (2026-12-11)

- Fallback sha is chosen in `secondChancePick` (tools/ci/nightly-push-history.ts, `lastCleanRun`/`lastPushableRun`), called by `pushLastGreen` (nightly-push.ts). Now a last green run older than `STALE_TARGET_MAX_AGE_MS` (48 h) is replaced by the PC-gate `lastGreenSha` when that descends origin/main, contains the old sha and is contained in main; otherwise the pick is `stale` with `staleTarget`, and the blocker reads "stale target: ... fix on main, a fresh green full run is needed". Test: tests/repo/nightly-push-stale-target.test.ts.
- Cause of "submit failed" for 401ebbf (read from `~/Library/Logs/dev.tte.nightly-e2e-submit.log`, lines 42-43): target 401ebbf was a fresh PC green (precheck skipped), the router returned a job id but a non-zero exit. The router stdout/stderr is not logged by `nightly-e2e.ts` (the `fail()` call at the submit site keeps only rc and a short text), so the real cause is unreadable. Follow-up: log the router tail in the not-run status so the next failure is diagnosable. Not done here (no PC contact allowed).
