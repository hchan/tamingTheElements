---
status: done
added: 2026-11-27
---

# Remove global copy of progress-of-ideas skill

- Goal: Only one copy of progress-of-ideas-getting-done-and-merges exists, the repo one.
- Next step: After wt-skill-progress merges, confirm .claude/skills/progress-of-ideas-getting-done-and-merges in the repo matches, then delete ~/.claude/skills/progress-of-ideas-getting-done-and-merges (outside the repo, so the coordinator or owner does it, not a worktree builder).
- Files likely touched: ~/.claude/skills/progress-of-ideas-getting-done-and-merges (delete); no repo file
- Size: S
- Sim-blocked: no
- Shared files: none

- Progress (2026-11-29): repo copy verified identical; global copy moved to ~/claudetmp/removed-skills/ by the coordinator.
