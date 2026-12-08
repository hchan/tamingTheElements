---
status: done
added: 2026-11-30
sim: no
size: small
---

# Stop hook: show how many planners it excluded

Rewritten scope: the hook has no epic-only exemption, so the original title was obsolete. `.claude/hooks/stop-agent-pool.sh` now counts the planners and reviewers it skips (non-builder agentTypes and worktree-less general-purpose agents) and prints "(N planners excluded)" in the pool-low message, so the number it shows is explainable.
