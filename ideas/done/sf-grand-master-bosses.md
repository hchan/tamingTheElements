---
status: done
added: 2026-11-12
---

# Grand-master boss ladder

Source of the idea: Street Fighter II / Marvel vs Capcom. Four CPU-only boss opponents at the end of World Tour with special rules, as SFII's Grand Masters. Ties to the existing boss and chapter 5 portal.

## Progress (2026-11-29)

Already built:
- World Tour (`src/game/app/tour-model.ts`) has 9 stages; stage 9 is a lone Eternal Void on the `void` location, Hard AI, the last boss (`LAST_BOSS_NAME`, `src/core/rules/opponents.ts`).
- Beating the Void completes the game (`src/core/rules/results.ts`, chapter 4 `defeatBoss`); the tour ends `won` with a victory card (`tourVictoryView`).
- Chapter 5 post-game exists in `src/core/data/chapters.ts`.
- Versus splash and an eclipse hour tint for the Void stage (`tour-hour.ts`).

Missing:
- Only one boss; no four-boss Grand Master ladder, no per-boss special rules, no boss-specific CPU behaviour, no boss intro card.

Ranked slices:
1. View: boss title card text helper `src/game/app/tour-title-card.ts` (built 2026-11-29, wired into the splash: ideas/done/tour-boss-title-card-splash.md). No src/core.
2. View: wire the card into `splashView` and add a boss name plate. No src/core.
3. View: boss-ladder data table (names, elements, intro lines) as a pure game-side module. No src/core.
4. Sim: boss special rules (extra health, rage phase, immunities). TOUCHES src/core, goldens, balance.
5. Sim: three more boss characters and a post-game ladder after the Void. TOUCHES src/core, sim data, balance.
