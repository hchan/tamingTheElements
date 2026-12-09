---
status: done
priority: medium
added: 2026-12-08
---

# Stop hook: stale NOT PUSHED text

Owner 2026-12-08: the Stop hook's NOT PUSHED line quoted a 30 h old failure with no age and no hint that fixes had landed since, so it ordered a re-diagnosis every tick. Done: `.claude/hooks/push-alarm.mjs` now prints the status age ("N h old") and, when commits landed on main after the status finished, says the cause may already be fixed and to run `pnpm nightly:diagnose` first (`tests/repo/push-alarm-hook.test.ts`).

## Progress

- DONE slice: status age and "commits landed since" hint in the NOT PUSHED line.
- MOVED slice: the builder undercount is filed as `stop-hook-waiting-builders-count`.
