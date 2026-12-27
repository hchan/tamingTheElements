---
status: done
added: 2026-11-12
sim: yes (assist call state, AI; SIM_VERSION bump) | size: large | blocked-by: declined 2026-12-24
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

## Outcome

**Declined 2026-12-24 (year-end triage). Not finished: one part was never built and another is still switched off.**

What exists:
- A tag while the opponent is stunned keeps the combo running (`src/core/sim/systems/arcade/tag.test.ts`, "a tag while the opponent is stunned keeps the combo running").
- The partner's super can chain after your own, and this is live (`DELAYED_HYPER_ENABLED = true`, SIM_VERSION 174, b94c371a2).
- Assist calls are built and switched off (`yAssist`, `ASSIST_ENABLED = false` in `src/core/data/arcade-assist.ts`). The 2v2 measurement at 64 seeds is NO-GO, zephra +5.2 pp and ishimi +5.1 pp ([assist-s16-balance-measure-1219](../done/assist-s16-balance-measure-1219.md)).

What was never built: cancelling your own move into a tag. A tag is still refused during a dash, a charge, a super and the recovery after a melee attack (`SwapBlock` in `src/core/sim/systems/swap.ts`; the only exception is the counter-swap out of block stun, also switched off).

To pick it up again: the assist measurement and go-live are tracked in [mvc-assist-sim-chain](../done/mvc-assist-sim-chain.md) and are not declined. A tag cancel would need a design, a sim change with a SIM_VERSION bump, goldens and a balance run.

Update 2026-12-27: the assist call went live at SIM_VERSION 183 in team fights against the computer ([assist-golive-1227 closed mvc-assist-sim-chain](../done/mvc-assist-sim-chain.md)). The tag cancel is what stays declined.
