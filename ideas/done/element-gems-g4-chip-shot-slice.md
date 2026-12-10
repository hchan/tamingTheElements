---
status: done
priority: low
added: 2026-12-08
---

# Element gems G4: chip screenshot slice

Real-game screenshot of the gem HUD buff chip (slice of [element-gems-g4](../brainstorm/element-gems-g4.md)). Long-gate spec
`tests/e2e/arcade-gem-chip-shot.spec.ts` (tier P2): the active hero is placed on an untaken gem, the sim grants the power-up, and the shot shows
the chip word and seconds ("HOMING 12S") readable beside the hero bar. No CSS change was needed. The Giant ring, audio cue, screen-reader line and burst screenshot stay in the parent.
