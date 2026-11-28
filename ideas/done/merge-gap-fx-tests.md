---
status: done
added: 2026-11-27
---

# Merge: gap-fx / game fx and view tests

Unmerged finished test-only branches (one new *.test.ts each, no src changes). None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md). Next step for all kept rows: merge via merge:queue.

- wt-gap-fx3 04a6afc2: sky-dust unit tests. Queued. Dup: no.
- wt-gap-fx6 92a8e38d: sim-event-bridge and lessonBridge tests. Queued. Dup: no.
- wt-gap-fx8 7337cee6, 7c3a6a33 (lint fix): super-slot, super-band, terrain-chip-icons tests. Unqueued, add to queue. Dup: no.
- wt-gap-fx9 b02a5701: idle-aura-schedule, ShakeDecay, PoseSlots tests (pose-shake-slots.test.ts). Queued.
- wt-gap-game16 b8572888: ShakeDecay camera-shake decay tests (pose-shake.test.ts). Queued. Overlaps ShakeDecay topic with fx9 but different file; keep both, check for redundant cases on merge (not a duplicate).
- wt-gap-game17 97f035d2: labelHintAlpha tests (terrain-view-hint.test.ts). Queued. Dup: no.

Next step: merge via merge:queue (enqueue fx8 first). Drops: none.

Done 2026-11-28: all listed branches cherry-picked onto wt-merge-gapuf (name collisions with main kept as sibling *-gap<sha>.test.ts files; ui11 kept as dom-nav-ui11.dom.test.ts).
