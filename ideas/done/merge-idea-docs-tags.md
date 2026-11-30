---
status: done
added: 2026-11-27
---

# Merge: idea-docs tagging branches

Finished, unmerged docs-only branches tagging brainstorm ideas with sim/size/blocked-by. All queued. Disjoint file sets (one idea file each), so no conflicts expected. Duplicates: no.

All: touches src/core, goldens or shared files: no.

- wt-idea-docs9 (2305cea6) tags 11 sim-related ideas.
- wt-idea-docs10 (e806bd3d) tags 12 UI/art/online ideas.
- wt-idea-docs11 (e85166c6) tags 14 a-f ideas.
- wt-idea-docs12 (e4ddad02) tags 14 e-l ideas.
- wt-idea-docs13 (81757159) tags 14 m-z ideas.

Next step for each: merge via merge:queue. Note: if any idea file was moved or edited on main since, expect a trivial conflict; re-tag.

Progress (2026-11-28): not yet merged, still ahead of main: wt-idea-docs11(1) wt-idea-docs12(1).

Shipped (2026-11-28): docs11 and docs12 cherry-picked onto main on branch merge-idea-docs-tags. Files moved since to ideas/done or in-progress got the tag in their new location; the stale brainstorm copy of corner-pushback-y-walls (tag from docs11) was applied in ideas/in-progress. No file was skipped.
