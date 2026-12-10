---
status: done
priority: low
added: 2026-12-08
---

# Hard AI spread measure slice

Step 1 of [hard-ai-spread](../brainstorm/hard-ai-spread.md): measurement only, no sim change. All 24 heroes, Arcade, 16 seeds, seed sets 1001 and 2001.

Commands (measurement, 4 runs, 4416 matches each): `corepack pnpm exec tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level 5 --seeds 16 --seed {1001,2001}`.

Numbers: 1v1 average sd 24.39 pp (12.3 quarrak to 86.2 echo); 2v2 average sd 17.71 pp (28.1 lavax to 80.4 curomo). Over/under lists and per-hero tables are in the idea file. Step 2 stays open.
