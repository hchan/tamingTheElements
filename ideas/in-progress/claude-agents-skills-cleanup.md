---
status: in-progress
added: 2026-11-28
sim: no | size: S
---

# Cut repo-owned .claude clutter

Owner said "go" (2026-11-28). Remove duplicate and superseded agents, skills and rules under `.claude/`; keep one copy of each. Not touched: `~/.claude`, hooks, `settings.json`, agent-memory.

Cut: agent hero-artist, repo-score skill, parity-check skill, phaser-code-reviewer (checks folded into code-reviewer), full-review skill (the workflow stays), plan-and-save-to-tmp-location, do-work-from-plan, replay, sim-run, balance-report skills, rules/agent-pool.md (merged into coordinator-loop.md).
