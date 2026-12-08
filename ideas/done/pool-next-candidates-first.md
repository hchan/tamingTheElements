---
status: done
added: 2026-11-30
sim: no
size: S
---
# pool:check --next prints candidates before blocked-by lines

Today `pool:check --next` prints the `blocked-by` lines first, so the coordinator needs a second `grep -v` to find the launchable candidates. Print launchable candidates first, then the blocked-by lines (or behind a flag). Test: output order with a mix of launchable and blocked ideas.

## Findings

## Progress
- Done: orderNextLines (pool-check-next.ts) wired in pool-check.ts; candidates, blocked lines, summary, rest. Note: print code lives in pool-check.ts.
