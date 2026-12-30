---
date: 2026-12-29
report: "The Ember, Gale or Stoneskin chip's time bar stayed full while its seconds counted down"
cause: "`collectStatusChips` gave the elemental chip `remaining: 1` although it has a length (idea [elemental-buff-chip-bar-drains](../../ideas/done/elemental-buff-chip-bar-drains.md))"
test: "`src/game/hud/status-elem-drain.test.ts`"
screenshot: "docs/qa/hud-elem-chip-drain.png"
---

Found by a HUD hunt against sim state (not owner-reported).
