---
status: done
added: 2026-12-15
priority: low
---

# Split survival helpers from arcade-versus

`src/game/app/arcade-versus.ts` was 445 lines. Move the Survival run helpers (`SurvivalCtx`, `beginSurvival`, `survivalPick`, `survivalStep`, `survivalBestCaption`) into `src/game/app/arcade-survival.ts`. No behaviour change.
