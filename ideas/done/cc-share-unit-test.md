---
status: done
added: 2026-11-30
---

# Unit test for cc-share

`src/game/fx/cc-share.ts` (the WeakMap hand-over of the CcTracker between cc-view and the pose layer) has no unit test. Add `src/game/fx/cc-share.test.ts`: share then get returns the same tracker, an unknown scene gives undefined, two scenes stay isolated.
