---
date: 2026-12-29
report: "High contrast changed during a fight changed the HUD portraits but not the hero bodies"
cause: "The body textures were picked when the sprite loaded or changed (idea [hero-grade-follows-high-contrast-mid-fight](../../ideas/done/hero-grade-follows-high-contrast-mid-fight.md))"
test: "`src/game/views/hero-grade-live.test.ts`"
screenshot: "docs/qa/hero-grade-contrast-on-1229.png"
---

Found by an accessibility hunt (not owner-reported).
