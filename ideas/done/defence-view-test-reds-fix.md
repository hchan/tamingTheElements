---
status: done
priority: low
added: 2026-12-08
---
# Fix defence-view test reds

Cause: d75b2a34a (mvc-super-jump-cue-slice) made DefenceFx call `view.arcade()?.superJump(id)`; the shared test rig stub `arcade` in src/game/fx/defence-view-rig.ts had no `superJump`, so any event feed threw "superJump is not a function". The view was correct (RenderArcade has superJump); the stub was stale.

Fix: add `superJump: () => false` to the rig's arcade stub.

Before: `vitest run src/game/fx/defence-view.test.ts` 3 failed | 10 passed (13). After: 13 passed (13), three runs in a row; typecheck and eslint clean.
