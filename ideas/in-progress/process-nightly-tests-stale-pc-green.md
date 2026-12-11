---
status: in-progress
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
