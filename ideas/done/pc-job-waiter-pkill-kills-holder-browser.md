---
status: done
added: 2026-11-29
---

# PC job: a queued waiter's cleanup may kill the running job's browser

`tools/ci/pc-job.ts` (remote script, `finish()`): every exit path, including a waiter that times out on the lane lock (exit 95) or gets SIGTERM while queued, runs `pkill -f -- "--user-data-dir=$TMPDIR"`. TMPDIR is per lane, not per job, so the pattern matches the Chromium of the job that holds the lane. Symptom: random "Target page, context or browser has been closed" in unrelated specs (status-ring, 2026-11-29, two jobs, 5 of 9 attempts), no OOM, normal load.
Evidence is circumstantial (timing overlaps with waiter timeouts); not yet proven. Check: compare waiter exit times (status.json of queued jobs) against the failure timestamps in results.json.
Fix sketch: set a `HOLDING=1` flag after the `flock` succeeds and only pkill then, or put the job id in the user-data-dir pattern. Test: a unit test over the generated script text (the waiter path has no pkill). Not src/core.

Done: 07aa8b4e7
