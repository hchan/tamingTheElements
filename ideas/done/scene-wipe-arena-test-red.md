---
status: done
added: 2026-12-01
---
# scene-wipe-arena-test-red

tests/repo/scene-wipe-shared-reduced.test.ts failed on main after world-tour-stage-fades: Arena calls `playSceneWipe(this.cameras.main, reduced())`. The test now accepts that when the local `reduced` helper calls `wipeReduced(`; Cinematic assertion unchanged.
