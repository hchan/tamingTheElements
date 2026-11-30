---
status: done
added: 2026-11-27
---

# Merge backlog: tester panel splits (long-ui4, long-ui8)

Finished, unmerged chain splitting openTesterPanel in src/ui/tester/panel.ts.

None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md) unless noted. None are duplicates unless noted.

## Branches (branch, sha, chain, what)
- wt-long-ui4 735f2af1, queued: extract createFrame and trapTab helpers.
- wt-long-ui8 a8084ec1 (on top of 735f2af1), queued: extract createOptionRow and createMatchGroup. Branch has 2 commits: ui4's commit plus its own.

## Flags
- src/core/goldens/shared files: no.
- Duplicate: ui4 is fully contained in ui8 (same sha 735f2af1), so ui4 is redundant once ui8 merges.

## Next step
- Merge wt-long-ui8 via merge:queue (it carries ui4's commit); then drop wt-long-ui4: duplicate/empty after that merge.

Progress (2026-11-28): not yet merged, still ahead of main: wt-long-ui4(1) wt-long-ui8(2).

Superseded (2026-11-29): the unmerged wt-long-ui4/ui8 chain is dropped; openTesterPanel was split afresh on main, see [split-tester-panel](split-tester-panel.md).
