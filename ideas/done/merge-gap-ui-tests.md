---
status: done
added: 2026-11-27
---

# Merge: gap-ui UI test branches

Finished, unmerged one-commit test-only branches (src/ui, src/game/app). Owner view of merge work left.

All: touches src/core, goldens or shared files: no.

- wt-gap-ui11 (8734711e) dom tests for navigateHash/jumpToFightChip. Unqueued. Duplicate: yes, of wt-gap-ui12. Next: drop: duplicate (ui12 is a superset, also covers focusHeading).
- wt-gap-ui12 (2db87a3f) tests navigateHash, jumpToFightChip, focusHeading. Unqueued. Duplicate: no (keeper). Next: merge via merge:queue (queue it).
- wt-gap-ui13 (0c02edb2) arcade-pick constants, TOUR_CONTINUES, inVisualOrder tests. Queued. Duplicate: no. Next: merge via merge:queue.
- wt-gap-ui15 (d46ae107) slotRole, WHEEL_ORDER, movesBody, tileDoneChip tests. Queued. Duplicate: no. Next: merge via merge:queue.
- wt-gap-ui16 (47a558cd) mulberry32, ELEMENT_FACTOR, ABOUT_LINES tests. Queued. Duplicate: no. Next: merge via merge:queue.
- wt-gap-ui6 (9346c621) roster-view helper tests. Queued. Duplicate: no. Next: merge via merge:queue.

Done 2026-11-28: all listed branches cherry-picked onto wt-merge-gapuf (name collisions with main kept as sibling *-gap<sha>.test.ts files; ui11 kept as dom-nav-ui11.dom.test.ts).
