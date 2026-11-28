---
status: done
added: 2026-11-28
---

# SubagentStop prints a launchable count

`subagent-stop-next-idea.sh` prints the raw brainstorm file count ("239 available"), none of which may be launchable. Print the number of ideas
that pass `pool:check` (no claimed shared file, no sim file while NOT PUSHED) instead.

Shipped: `launchableIdeas` now skips ideas with a `## Plan` section, blocked on PC/GPU/art/backend, and sim-touching ideas under a sim hold (`.claude/sim-hold.on` or `TTE_SIM_HOLD=1`); the SubagentStop hook prints that count (233 -> 230 plain, 118 under sim hold).
