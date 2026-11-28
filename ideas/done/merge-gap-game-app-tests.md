---
status: done
added: 2026-11-27
---

# Merge: gap-game / inp / misc app tests

Unmerged finished test-only branches (one new *.test.ts each, no src changes). None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md). Next step for all kept rows: merge via merge:queue.

- wt-gap-game13 71cda8ca: exportFilename and describeError tests. Queued.
- wt-gap-game3 c7b88922: sheet-spec tests (rowKey, framesIn, rowIndex, ALL_ROWS). Unqueued, add to queue.
- wt-gap-game6 bd22b961: fixed-step driver constants and battleSpeed tests. Queued.
- wt-gap-inp3 caa459ed: tutorial-setup tests. Queued.
- wt-gap-misc15 1a638381: launch stage art constants and SWAP_MASK tests. Queued.

All: no duplicates, no shared files, no src/core or goldens.
Next step: merge via merge:queue (enqueue game3). Drops: none.

Done 2026-11-28: all listed branches cherry-picked onto wt-merge-gapuf (name collisions with main kept as sibling *-gap<sha>.test.ts files; ui11 kept as dom-nav-ui11.dom.test.ts).
