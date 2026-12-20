---
status: done
added: 2026-12-19
priority: medium
sim: no
---

# Assist HUD view S15 (assist-s15-hud-view-1219)

Source: [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md), slice S15 (HUD view with a real-game screenshot).

Check whether S15 is already built (indicator, slot model, wiring, `?ff=assist` spec); if so, run the spec for a fresh screenshot and record the evidence.

## Outcome

S15 was already complete; no code changed. Evidence: `src/game/hud/assist-indicator.ts:43` (chips), `src/game/hud/assist-slot.ts:27` (slot model), `src/game/scenes/Arena.ts:404` (feeds `assistView`), `src/game/scenes/Hud.ts:266` (draws), unit tests `assist-indicator.test.ts`, `assist-indicator-more.test.ts`, `assist-slot.test.ts`, and the e2e `tests/e2e/assist-hud-shot.spec.ts` (`?ff=arcade,assist`). Re-run on the PC today: 1 passed; screenshot `.scratch/assist-chip.png` shows "ASSIST ok" under each bar, clear of other HUD text. `ASSIST_ENABLED` stays false.
