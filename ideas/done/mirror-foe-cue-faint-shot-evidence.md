---
status: done
added: 2026-11-29
sim: no | size: S
---

# Mirror foe cue still faint in the fixed-tick shot

In `.scratch/headless-shots/mirror-foe-earth.png` (rokcore vs rokcore, tick 140) the only mark telling the foe from the player is a soft red halo behind the right sprite plus the HUD side. At a glance the two rock golems read as identical. Evidence for [mirror-foe-cue-stronger](../done/mirror-foe-cue-stronger.md); re-shoot with tests/e2e/headless-fixed-tick-shots.spec.ts after a change. Related: [headless-screenshot-followups](../brainstorm/headless-screenshot-followups.md).

## Done 2026-11-29

Added a flat crimson floor ring under the foe (FOE_FLOOR_*, placeFoeCue in character-view.ts); tests pin the floors.
