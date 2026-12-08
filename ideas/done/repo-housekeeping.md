---
status: done
added: 2026-11-12
---

# Repo housekeeping

Clean the stale agent worktrees (agent-aeb6b63a95f3b52f9, agent-a62cdc7d8477edbf4, agent-ade3ba6ffbb851b79, agent-abae408bc9be42aaa) after checking each for unmerged work; remove duplicate project memory files once the owner confirms; check ~/claudetmp for scripts a commit depends on and move them to tools/.

## What shipped

- Worktree cleanup: `pnpm worktree:prune` (tools/dev/worktree-prune.ts; dry run by default, `--apply` removes merged, clean, unlocked worktrees, skips active ones, archives `.scratch/` to ~/claudetmp/archive/). The four named worktrees and their branches no longer exist (checked 2026-11-28).
- ~/claudetmp scripts: tools/ and tests reference it only as a venv or scratch location; no committed artifact depends on a loose script there (checked 2026-11-28).
- Not done on purpose: duplicate memory files live outside the repo and need the owner's confirmation (tracked as a follow-up, not here). Stale branches and the legacy tag are never deleted by this idea.
