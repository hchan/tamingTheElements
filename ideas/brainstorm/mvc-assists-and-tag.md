---
status: idea
added: 2026-11-12
sim: yes (assist call state, AI; SIM_VERSION bump) | size: large | blocked-by: FUN-DESIGN section; mvc-variable-assist shares the design
priority: medium
---

# Assist calls and tag combos

Source of the idea: Street Fighter II / Marvel vs Capcom. MvC-style: call the benched hero for one move while the active hero stays, tag cancels mid combo, a team super. Tag exists; assists are the new part. Needs FUN-DESIGN section and AI.

## Progress

- 2026-12-10 (assist-call-design-dark-slice): FUN-DESIGN 2.31 written (input bit 17, cooldown, damage taken, Tag rules), dark data `src/core/data/arcade-assist.ts` (`ASSIST_ENABLED = false`, 24-row table, estimates) with a test. Remaining: sim wiring, input bit, go-live, balance.
- Remaining (from mvc-3v3-select-and-regen): show the assist type per hero on the team select screen once assists are wired.
- 2026-12-10 (assist-call-allowed-dark): dark pure `assistCallAllowed` and `assistRowFor` in `src/core/sim/systems/arcade/assist.ts` with tests; cooldown is an argument (no state field). Remaining: cooldown state, input bit, the call, go-live.
- 2026-12-10 (assist-kind-label-dark): dark pure `assistLabel` in `src/game/app/assist-label.ts` with tests; remaining: mount it on the team select screen at go-live.
- 2026-12-10 (assist-label-team-stack): `assistLabel` is mounted (module moved to `src/ui/screens/assist-label.ts`, since ui may not import src/game/app): optional `assist` chip on the team stack row, set in roster-render; hidden while `ASSIST_ENABLED` is false.
- 2026-12-17 (mvc-assists-and-tag): cooldown state already existed (`SimState.assist` `AssistT.readyAt`, absolute tick, so no decrement needed); added dark pure `assistReadyAt`/`assistCooldownLeft` and `assistCallAllowed` now defaults its cooldown argument to that state, with tests. No hash, golden or SIM_VERSION change. Remaining: go-live, balance.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

The "Remaining: sim wiring, input bit, the call, go-live, balance" lines above are stale: the sim chain (`assistStep`, bit 17, entry cast, hittable assistant), AI rules, input binding, HUD, Guide card, audio and fx are all built and on main behind `yAssist` / `ASSIST_ENABLED = false` (see mvc-assist-sim-chain.md and the done ideas assist-s12-ai-rules-1223, assist-s12b-kind-trigger-1223, assist-input-binding, assist-yassist-golden-1223). Balance is NO-GO at S16 (dbdb5366b). Real next slice: the S16 repeat and S17b go-live tracked in mvc-assist-sim-chain.md; the tag-cancel and team-super parts of the title are separate (delayed hyper is in mvc-team-meter-and-dhc.md). No new brief from this file.

Note 2026-12-24: nothing is owed here any more (balance repeat and go-live are in mvc-assist-sim-chain). Close it with the next branch that edits `src/core/data/arcade-assist.ts`, whose header comment names this path.
