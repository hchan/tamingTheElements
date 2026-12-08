---
status: done
added: 2026-11-27
---

# Merge backlog: misc (skill-progress, splash-s6)

Two unrelated finished, unmerged one-commit branches.

None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md) unless noted. None are duplicates unless noted.

## Branches (branch, sha, chain, what)
- wt-skill-progress d911e306, queued: adds the progress-of-ideas-getting-done-and-merges skill (one SKILL.md, 27 lines).
- wt-splash-s6 ccbb8878, UNQUEUED: round plate backing choice helper for the ROUND banner (src/game/hud/round-cards.ts plus test; round-cards is not on the shared-file list).

## Flags
- src/core/goldens/shared files: no. Duplicate: no (the skill is already listed as available, check it is not already on main under another path before merging).

## Next step
- skill-progress: merge via merge:queue.
- splash-s6: enqueue, then merge via merge:queue.

Progress (2026-11-28): not yet merged, still ahead of main: wt-splash-s6(1).

Shipped (2026-11-28): skill-progress already on main (.claude/skills/progress-of-ideas-getting-done-and-merges); splash-s6 cherry-picked as ea2ba128a on merge-misc-skill-splash.
