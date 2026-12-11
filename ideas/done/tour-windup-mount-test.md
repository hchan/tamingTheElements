---
status: done
added: 2026-12-09
sim: no
size: S
priority: low
---

# Test mountWindupCue

`mountWindupCue` in `src/game/app/tour-windup.ts` is not tested, only `windupLook` is. Add a happy-dom test (`src/game/app/tour-windup-mount.dom.test.ts`; the draw writes `window.__TTE__.windup`). Test only, no source change.
