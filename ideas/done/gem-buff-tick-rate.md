---
status: done
sim: no
size: S
added: 2026-12-08
---

# gem-buff-tick-rate

`src/game/hud/gem-buff-model.ts` hard-codes `TICKS_PER_SECOND = 50`. Derive it as `1000 / TICK_MS` (import from `@core/menu-index`, as help-guide.ts does) and derive the test's seconds from GEM_BUFF_TICKS and TICK_MS.
