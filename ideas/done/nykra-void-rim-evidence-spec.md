---
status: done
added: 2026-11-29
size: S
---

# Spec that proves the Nykra-on-Void rim (and Wispera halo) in a real fight

The floor rim applies only when `firstBackdropElement` returns the floor element (void only for a void-element hero or the Void boss). A screenshot of Nykra on lava shows no rim by design. Needs an Arcade setup that reaches the Void floor, then a headless 1280x720 shot plus an assertion that `CharacterView` reports the rim. Builder af614c59d4c66ff52 owns the first attempt; this records the setup requirement.

## Done (2026-11-29)

`tests/e2e/nykra-void-rim.spec.ts` now asserts the rim through a new `arena.halos()` probe (Nykra on the Void boss: halo visible, tint 0xe6d2ff, alpha 0.6; Wispera on the same floor keeps its plain glow halo; Nykra vs a non-void foe has no halo) and attaches 1280x720 shots. Run: PC short lane job 20261129-233124-short-97e727, 3 passed. Viewed: Nykra shows a lavender glow around the body against the purple Void arena; Wispera shows a pale blue halo.
