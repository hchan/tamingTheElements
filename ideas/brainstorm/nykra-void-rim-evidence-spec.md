---
status: idea
added: 2026-11-29
size: S
---

# Spec that proves the Nykra-on-Void rim (and Wispera halo) in a real fight

The floor rim applies only when `firstBackdropElement` returns the floor element (void only for a void-element hero or the Void boss). A screenshot of Nykra on lava shows no rim by design. Needs an Arcade setup that reaches the Void floor, then a headless 1280x720 shot plus an assertion that `CharacterView` reports the rim. Builder af614c59d4c66ff52 owns the first attempt; this records the setup requirement.
