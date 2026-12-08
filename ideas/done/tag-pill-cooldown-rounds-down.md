---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Tag pill cooldown rounds down

`tagReadout` in src/game/hud/tag-fx.ts formatted the ticks left with `toFixed(1)`, rounding to nearest: 2 ticks showed "TAG 0.0s" while the tag was still refused, and 121 ticks showed 2.4s where the swap notice says 2.5s. Round up to the tenth like `stunSecs` and `swapSeconds`.
