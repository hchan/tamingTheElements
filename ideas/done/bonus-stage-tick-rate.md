---
status: done
sim: no
size: S
added: 2026-12-08
---

# Bonus stage tick rate from TICK_MS

`BONUS_TICKS_PER_SECOND` in `src/game/app/bonus-stage-model.ts` is a bare 50. Derive it as `1000 / TICK_MS` (import from `@core/menu-index`, never `@core/index`), keep the export name, reword the header comment to "the sim rate".
