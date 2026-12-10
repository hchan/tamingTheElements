---
status: done
priority: low
added: 2026-12-08
---

# Element gems G4: audio cue and screen-reader line slice

Slice of [element-gems-g4](../brainstorm/element-gems-g4.md). `arcade-cues.ts` now plays the `gem-cues.ts` pickup chime per element (and the fizzle when
`power` is -1) on `gemTaken` (no longer in `SILENT`); `announcer.ts` says "Your Fire gem: Homing shot." or "Enemy Earth gem fizzled." (polite, words not colour).
Tests: `arcade-cues.test.ts`, `a11y.test.ts`. No sim change, no SIM bump. The Giant ring mount and burst screenshot stay in the parent.
