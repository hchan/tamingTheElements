---
status: done
sim-blocked: yes
added: 2026-11-12
---

# Objective modes

Source of the idea: World of Warcraft arena PvP. Capture-the-point or carry-the-flag style variants of Versus with the Archon power-point idea; 1v1 version: a central orb that grants a buff to the holder. A mode that does not use mode words in the menu: a stage rule.

## Findings (2026-11-29)

Sim-blocked: yes. A central orb with a holder buff is simulation state (a pickup position, a holder id, a hold timer, a buff
that changes damage or speed), so it cannot be a view or findings slice. Nothing in `src/` already models a stage pickup;
`src/core/rules/objectives.ts` is the World Tour objective list, unrelated.

Exact hook points for the sim builder (one sim claim, goldens change only when the flag is on):

- Flag: `src/core/flags.ts` next to `rulesetArcade` (a `stageOrb` flag, off by default so every existing golden hash is
  unchanged; on only through `?ff=stageOrb` or a stage rule, never a menu word).
- State: a new fixed block on `SimState` in `src/core/sim/state.ts`, zero length unless the flag is on, like `arcade`
  (`[orbX, orbHolder, orbHoldTicks, orbRespawnAt]`, all `Int32Array` ints, LUT/integer maths only).
- System: one new `orbSystem` in the `SYSTEMS` array of `src/core/sim/step.ts`, after `movement` (pickup by overlap
  with the mover's final position) and before `abilities`; holder death or a hit-knock drops the orb in `death.ts`.
- Buff: read in the damage path (`src/core/rules/damage.ts`) as a small multiplier for the holder (design number: +15 %
  damage, holder shown on the HUD), plus a hold-score tick that ends the round at a hold target (`systems/arcade/round.ts`).
- View: `RenderView` in `src/core/sim/view.ts` gets `orb: {x, holder, heldPct}`; the renderer slice (a lazy `orb-view`
  chunk beside `terrain-view`) and a pure `orb-fx.ts` with a unit test follow once the read-out exists.
- Tests: step test that a pickup, drop on death and respawn are deterministic across a 2-seed replay; balance compare
  with the flag on before any `golden:record`.

Design choice: the orb spawns at mid-arena after 10 s, respawns 15 s after a drop, holding it scores toward the round,
and it is one stage rule (Orb Stage), so no mode word shows to players.

## Progress

- 2026-11-29: scoped; Sim-blocked recorded with hook points. No code written. Next: sim builder when the sim claim is free.
