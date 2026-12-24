---
status: done
added: 2026-11-12
sim: yes (team meter in SimState.teams; SIM_VERSION bump) | size: large | design decided 2026-12-14, see docs/design/delayed-hyper.md
priority: medium
---

# Shared team meter and hyper combos

Source of the idea: Street Fighter II / Marvel vs Capcom. One meter for the team, stack levels, a delayed hyper combo that swaps heroes mid super. Check against the existing meter (METER_BAR) and super archetypes.

Merged 2026-12-10: mvc-delayed-hyper. Unique lines carried over: chain two supers in a row (delayed hyper) for extra damage, with a meter cost per level;
a team hyper where all three heroes act at once; check the chaining against the Super archetypes before design. Sim: super chaining and meter cost
(SIM_VERSION bump).

Progress (2026-12-10): dark data slice for the delayed hyper done (`ideas/done/delayed-hyper-dark-data.md`, `docs/design/delayed-hyper.md`); sim wiring, team hyper and the meter-bar call remain open.

Progress (2026-12-10): dark world-state context and `delayedHyperReady` done (`ideas/done/delayed-hyper-context-dark.md`); the call site, assist state and SIM_VERSION bump remain open.

Progress (2026-12-17 (delayed-hyper-s1-flat-cost-chain-target)): design slice S1 built dark: flat `DELAYED_HYPER_COST` (D2, level dropped), `ticksSinceLinkStart` read from the live super fx `spawnTick` (D4, frozen ticks refused), `chainTarget` (cyclic, D5) and `chainPressReady` (pending press only, not chord, not older than the link, D3) in `src/core/sim/systems/arcade/delayed-hyper.ts`; flag `DELAYED_HYPER_ENABLED` still false, no SIM_VERSION bump, nothing in the pipeline imports it. Remaining: S2 performSwap entrance param, S3 super.ts wiring, S4 AI, S7 flip (bump), S8, S9, S10.

Progress (2026-12-17 (delayed-hyper-s2-swap-entrance)): slice S2 built dark: `performSwap(..., entrance = true)` and `tagEntrance(..., entrance = true)`; with `entrance` false the casts are skipped, `tagIn` carries `entrance` 0 and `hyper` 1 (the field is absent on the default path), invulnerability and the cooldown booking stay. No SIM_VERSION bump, goldens untouched. Remaining: S3 super.ts wiring, S4 AI, S7 flip (bump), S8, S9, S10.

Progress (2026-12-19 (delayed-hyper-s3-super-wiring-1219)): slice S3 built dark: `chainSuper` in `src/core/sim/systems/arcade/super.ts` (fresh Super press while the team super runs and `delayedHyperReady`: cut without after-effects, `performSwap(..., entrance = false)`, partner super via `startSuper(..., chained)` with `superStarted.chained` 1; every refusal is checked before the cut). Behind `DELAYED_HYPER_ENABLED` (still false), no SIM_VERSION bump, goldens and balance baseline unchanged; flag-on path covered by `arcade/super-dhc.test.ts`. Remaining: S4 AI, S7 flip (bump), S8, S9, S10; the `sim-property-checks.ts` chained-superStarted rule moves to S7.

Progress (2026-12-22 (delayed-hyper-s7-flip-1222)): slice S7 done: `DELAYED_HYPER_ENABLED` true, SIM_VERSION 174, DETERMINISM note, the chained-superStarted rule now in `sim-property-checks.ts`; all 16 golden fixtures re-recorded header-only (simVersion), balance:compare 0 deltas (AI knob off). Remaining: S8 AI flip, S9 help, S10 proof screenshot.

Progress (2026-12-23 (delayed-hyper-s9-s10-help-shot-1223)): S9 and S10 done: Guide card `delayed-hyper` (src/ui/screens/guide-data.ts, test pinned in guide-data.test.ts) and proof shot docs/qa/delayed-hyper-team-chain.png. Remaining: S8 AI flip.

Progress 2026-12-23 (audit, brainstorm-stale-progress-1223): checked. Delayed hyper is live (S7 flip, SIM_VERSION 174) with S9 Guide card and S10 shot done. The AI chain rule exists (delayed-hyper-s4-ai-chain-1220) but `ARCADE_AI_HYPER_CHAIN_ON` is still false (`src/core/agents/scripted-ai/arcade-hyper-chain.ts:11`; AI hyper chain match test fc62245b6). Real next slice: S8 AI flip (flip `ARCADE_AI_HYPER_CHAIN_ON`, SIM_VERSION bump, goldens, balance:compare). The team hyper (three heroes at once) and the shared team meter levels have no slice and stay design-only.

Decision 2026-12-23 (team-hyper-close-1224): no separate team hyper and no shared team meter levels will be built. D8 in docs/design/delayed-hyper.md already defines the team hyper as the three-link chained super, which is live with its banner. Heroes casting at the same time would need more than one super slot per team, for little gain: a full chain already spends all three bars, and the supers share one stun cap. Name rule: "team hyper" means the chain; simultaneous casting, if it returns, is the "all-out super". Reopen only if assists are live and playtests find the chain lacking. The unmerged data commit 2eaf453749 is not to be rescued. Only the AI flip is left: ai-hyper-chain-knob-override-1224, then ai-hyper-chain-flip-1224.

## Outcome

Closed 2026-12-24. The delayed hyper chain is live for players (SIM_VERSION 174) with its Guide card. No separate team hyper or team meter levels will be built. Only the AI flip is left, in ai-hyper-chain-flip-1224.
