---
status: idea
added: 2026-11-28
---

# status-ring "draw, stack and clear" times out every run

PC short run 2026-11-28 (main c3d6b8c): `tests/e2e/status-ring.spec.ts` "status rings draw, stack and clear" failed 4 of 4 attempts (normal and reduced motion, with retries), each at about 2.7 min, so it is consistent, not load noise. Already recorded in known-red.json (see ideas/done/status-ring-reduced-motion-tide-flaky.md for history). Next step: find what the test waits for and why it never arrives.

## Findings (2026-11-28)

Cause: nothing is missing; the test is just long (about 100 screenshots plus pixel diffs). On the PC with load around 15 it took 2.2 min (normal) and 1.5 min (reduced motion) and passed, so the old `test.setTimeout(150_000)` left almost no margin; any overlapping PC job (one full-lane job in this session was lost to overlap with a short one) pushes it past 150 s, which matches the timeouts at about 2.7 min.
Fix: timeout raised to 300 s in tests/e2e/status-ring.spec.ts. Repeat runs after the change are in the commit report.
Follow-up: once green on repeat runs, remove the entry from tools/ci/known-red.json (shared; coordinator).

## Progress (2026-11-29)

The 300 s timeout is not the problem any more. Two PC short runs (job 20261129-075405-short-a3cc98: 5 attempts; job 20261129-082221-short-5e91c3: 1 pass, 4 fails) died with "Target page, context or browser has been closed" after 2 s to 113 s, load about 12, 19 GB RAM free, so not OOM or a timeout. In the second job the first test passed (134 s); later ones lost the browser at random points, and each failed attempt restarts the worker, so the next test fails too. The spec is not the cause.
Likely cause (inferred, not proven): tools/ci/pc-job.ts finish() runs pkill -f on --user-data-dir=$TMPDIR for every job, including queued waiters that time out (exit 95) or are cancelled, and a lane shares one TMPDIR, so a dead waiter kills the lock holder's Chromium. Several agents queued short jobs on the PC meanwhile (my own first run hit "PC busy: lock wait timed out"). Follow-up: ideas/brainstorm/pc-job-waiter-pkill-kills-holder-browser.md. known-red.json entries set to open (line 78 and "freeze and daze plates").
