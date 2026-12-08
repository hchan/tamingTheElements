---
status: done
added: 2026-11-27
---

# Merge: gap-hud tests

Unmerged finished test-only branches (one new *.test.ts each, no src changes). None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md). Next step for all kept rows: merge via merge:queue.

- wt-gap-hud7 85fbb825, ba5aa45d: slotWord kinds, tagSlot, showStrikeCues tests (action-bar-gap.test.ts, a new file; does not edit action-bar.ts). Unqueued, add to queue.
- wt-gap-hud8 193b0361: fraction, shade, elementGlyph/elementCue tests (bars-pure.test.ts). Queued.
- wt-gap-hud10 748265a6, d81e7757, b430c53a: resetPlaceState, bar-groups constants, framesOf/frameName tests; two follow-up commits fix a redundant cast (same subject twice). Queued.

Duplicates: none. Possible overlap with merged "bars collectSide tests (gap-hud6)" is a different symbol set.
Next step: merge via merge:queue. Drops: none.

## What shipped

hud7 (action-bar-gap.test.ts) and hud10 (place-state-groups.test.ts, frame-names.test.ts) applied as net diffs, test-only. hud8 was already on main.
