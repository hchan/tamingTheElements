---
status: done
priority: low
added: 2026-12-08
---

# Element gems g4: HUD buff icon slice

Parent: [element-gems-g4](../brainstorm/element-gems-g4.md). The gem pickup buff gets a HUD status chip (word, seconds, draining bar), reading only `SimState.gems`.

Done 2026-12-10: `src/game/hud/gem-buff-chip.ts` (+ test) turns `SimState.gems` (GemT active, until) plus the stage element into a friendly status chip (word such as GIANT, seconds, draining bar, `steady` under reduced motion). `collectStatusChips` takes the gem block as a last optional argument; the Arena publishes a getter under `GEMS_REGISTRY_KEY` and `HudStatusChips` reads it (active hero only). No src/core change, no new events. No e2e added (no screenshot of the chip yet).
