---
status: done
added: 2026-12-11
priority: high
sim: no
---

# Nightly targeted c7e7fa5 "tip" five nights: was main frozen, or did `main` resolve to origin?

Facts (measured, `~/Library/Logs/dev.tte.nightly-e2e-submit.log`): five consecutive 23:00 submits (about 2026-12-02 to 12-06) printed `nightly: target c7e7fa5 (tip: lastGreen is stale or its age is unknown)` then `precheck gate:commit at c7e7fa5: FAIL`; the weekly rest tier on 12-06 also targeted it. The tip comes from `git('rev-parse', 'main')` at tools/ci/nightly-e2e.ts:151, run in `d.repo`.

## Finding (2026-12-11)
- The launchd job's WorkingDirectory is the main checkout (`dev.tte.nightly-e2e-submit.plist`), and `git()` uses `d.repo` as cwd (nightly-e2e.ts:141), so `main` is the real local main, not origin and not a worktree ref.
- Local main was NOT ahead of c7e7fa5 in that window: `git log main --since=2026-12-02T10:00 --until=2026-12-07` lists 0 commits, the reflog of main has no entry after 2026-12-02 02:34 until 2026-12-07, and first-parent commits per day show none on 12-03..12-06 (257 on 12-02, 72 on 12-07, 819 on 12-08). c7e7fa5 (committed 2026-12-02 09:32) was the true tip; main was frozen, then resumed 12-07. The premise "many commits after c7e7fa5 in those days" does not hold.
- Cause: main was frozen (no merges 12-03..12-06) on a sha whose `gate:commit` precheck failed, and last-green was stale, so the tip fallback retried the same red sha each night. Not a `rev-parse` bug.
- Still possible now: the tip fallback is correct as written; nights 12-08..12-10 used last-green. The remaining exposure (a frozen red main failing the precheck every night) already raises `notRunAlarm` (nightly-e2e.ts:176).

## Progress
- 2026-12-11: investigated, no code cause; no code change. Closing with the finding.

Outcome 2026-12-11: merged (41c228eb0 / a1c827398); no code cause found, main was frozen, no change needed.
