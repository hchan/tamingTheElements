---
status: idea
added: 2026-11-29
---

# Bench support HUD: map sim events and draw the markers in Phaser

sim: no | size: small | blocked-by: the backline support sim slices (events must exist before the mapping is real)

Follow-up of [support-bench-hud](support-bench-hud.md), which holds the design and the shipped pure model (`src/game/hud/bench-support-markers.ts`). Not duplicated here; the two remaining slices are:

- Map the real sim support events (heal, boost, cleanse) onto `BenchSupportEvent`.
- Draw the markers on the bench chips in `hud-portraits.ts` (shared Hud file, one agent at a time), with the reduced-motion static variant.

Parent design: [backline-support-abilities](backline-support-abilities.md).
