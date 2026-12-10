---
status: idea
priority: low
added: 2026-12-09
---

# Stop hook pool count matches ListAgents

The Stop hook `.claude/hooks/stop-agent-pool.sh` undercounts running builders. It reported 0 to 1 of 5 while ListAgents showed 2 builders plus a scout, repeatedly for hours. It also repeats the same NOT PUSHED note every turn, which buries any new information.

Wanted:

- Count the same running-agent list that ListAgents shows, so the hook and the coordinator agree on "N of target".
- Treat a scout under its 15-minute quiet limit as work in progress, not as an idle slot.
- Dedupe identical notices by a state hash: print the NOT PUSHED note once per distinct state, and again only when the hash changes.

Test: a repo test that feeds the hook a fixture agent list (2 builders, 1 scout) and expects the count to match, and that a second run with the same state prints no repeated note.
