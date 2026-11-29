---
status: done
added: 2026-11-29
sim: no
size: S
---

# Night of 2026-11-29 NOT PUSHED

Cause (one line): the newest full e2e (c4cabb0) was RED on 2 unrecorded specs and the fix step stopped at "could not prepare the fix worktree", so the push step fell back to the stale last-green run 396f450 (2026-11-27), which origin/main (30564f3, pushed 2026-11-28) does not descend from ("diverged; no push, never forced"), leaving 2070 local commits unpushed.

Evidence (tte-gate files, no hosts or credentials):
- nightly-fix-status.json: state red-unfixed, sha c4cabb0, blockers ["could not prepare the fix worktree"], finished 07:54Z.
- nightly-push-status.json: verdict green at 396f450, pushed false, blockers "origin/main is not an ancestor of the tested commit (diverged)" and "the tested commit has nothing to push".
- nightly-status.json: RED at c4cabb0, 2 failed (responsive.spec.ts menu/help/garrison/battle; weather-d5-help.spec.ts Sky lesson), full run 1h54m, 599 tests.
- nightly-precheck.json: gate:commit FAIL at c4cabb0; its tail was a column of vitest passes cut mid-line (killed), so `nightly:status` printed a dump with no reason. Fixed on this branch (failure lines only, colour codes stripped; see nightly-precheck-show-failing-tests.md).
- nightly-watch.log: the watcher's job raw-20261129-060008 ended with a broken ssh pipe (rc 1) before collect.

Do next:
1. Find why the fix step cannot prepare its worktree (stale worktree dir or branch lock under the fix path?) and put the git error in the blocker line. Test: a pre-existing fix worktree is reused or cleaned.
2. The push second chance must not fall back to a green run that origin/main does not descend from: say "last green is older than origin/main" and require a fresh run.
3. Record or fix the two reds (responsive, weather-d5-help) and find why the gate:commit precheck on c4cabb0 failed (it was killed mid-output).

## Update (2026-11-29, re-diagnosis on main 4c38d952e)

Items 1 and 2 are already on main: the fix-worktree prep self-heals and names its step (6a1d3e654, 79ac3b71c), and `pushLastGreen` now reports a stale last green instead of pushing it. The `.git/tte-gate` status files predate those commits, so `nightly:status` still shows the old blockers. `nightly:fix --dry-run` now plans cleanly for c4cabb0. Still open: item 3. The responsive red (Training help link made 7 chips, spec expects 6) is not fixed; the weather-d5-help Sky locator was (cdd213160). The only way to clear NOT PUSHED is a fresh full run of current main; the precheck gate:commit failure at c4cabb0 has no recorded reason (tail was cut), so rerun `gate:commit` on main to see whether it is real.

## Update (2026-11-29, builder re-check on main c7f684ad2)

Both messages were traced; no new code needed.
- "could not prepare the fix worktree" (tools/ci/nightly-fix-loop.ts, prep step): covered by 6a1d3e654 (self-heal locked or branch-held worktree), 79ac3b71c (names the failing step) and 0af324c8e (low-disk prep, `blocked: disk`). The recorded status file predates them.
- "origin/main is not an ancestor of the tested commit (diverged)" (tools/ci/nightly-push.ts, nightly-fix-loop.ts, nightly-fix-logic-land.ts): origin/main (pushed 2026-11-28 outside this job) is ahead of the stale last-green run 396f450; that divergence is not a code bug. abf406759 now says "last green full run is older than origin/main" and asks for a fresh run. Not ours to fix.
- Remaining: item 3 only (fresh full run of current main; responsive chip count red).

Done 2026-11-29 (stale sweep): items 1-3 done (6a1d3e654, 79ac3b71c, abf406759; responsive fixed 5610ad079); only a fresh nightly run of main remains.
