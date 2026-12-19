---
status: idea
added: 2026-12-19
sim: no
size: S
priority: medium
---

# stop-hook-count-dedupe test went red once in a merge

tests/repo/stop-hook-count-dedupe.test.ts ('prints the NOT PUSHED note once per state, again when the blocker changes') failed in the post-merge repo run of the pool:check --next merge (rc=21 at about 03:00 on 2026-12-19) and passed 2/2 on main right after. Find the shared state or timing it depends on (hook reads outside its temp repo, wall-clock, concurrent runs), make it hermetic, prove with a 20x loop before and after. Files: tests/repo/stop-hook-count-dedupe.test.ts, .claude/hooks/stop-agent-pool.sh.
