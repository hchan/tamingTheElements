---
status: done
priority: medium
added: 2026-12-08
---

# Stop hook: stale NOT PUSHED text

Owner 2026-12-08: the Stop hook's NOT PUSHED line quoted a 30 h old failure with no age and no hint that fixes had landed since, so it ordered a re-diagnosis every tick. Done: `.claude/hooks/push-alarm.mjs` now prints the status age ("N h old") and, when commits landed on main after the status finished, says the cause may already be fixed and to run `pnpm nightly:diagnose` first (`tests/repo/push-alarm-hook.test.ts`).

## Progress

- DONE slice: status age and "commits landed since" hint in the NOT PUSHED line.
- OPEN slice: `stop-agent-pool.sh` counts a builder as finished when its output ends in end_turn, so builders waiting on their own whole-repo run read as "~0 of 5". Count them (for example by an unmerged worktree under .claude/worktrees with an open claim) so the hook stops ordering launches past the cap. File as `stop-hook-waiting-builders-count` (low).
