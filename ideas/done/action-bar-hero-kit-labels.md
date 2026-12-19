---
status: done
added: 2026-12-10
priority: medium
---

# Action bar hero id for slot-3 trap labels

`RenderArcade.heroId(id)` (read-only view read-out, no sim change) returns the character def id, and `arcadeBarOf` sets `ArcadeBar.hero` from the active hero, so `signatureTrapName` labels the dark Rime Urchin and Bloat Slime traps (and the other signature traps) when their flags are on. With the real flags (all off) labels are unchanged. Test: `action-bar-arcade.test.ts` with injected flags. Follow-up of [signature-trap-label-wire](signature-trap-label-wire.md). Parent: [action-bar-rethink-hero-kits](../in-progress/action-bar-rethink-hero-kits.md).
