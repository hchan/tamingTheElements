---
status: brainstorm
added: 2026-11-28
---

# SubagentStop prints a launchable count

`subagent-stop-next-idea.sh` prints the raw brainstorm file count ("239 available"), none of which may be launchable. Print the number of ideas
that pass `pool:check` (no claimed shared file, no sim file while NOT PUSHED) instead.
