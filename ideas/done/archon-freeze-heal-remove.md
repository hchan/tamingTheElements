---
status: done
added: 2026-11-12
priority: medium
---

# Freeze, heal, remove spells

Source of the idea: Archon II. Archon II's utility spells: freeze an enemy (shifts upkeep to the caster), heal an ally, remove a summoned piece. Heroes get one utility spell each, balanced as cooldown abilities.

## Progress

Gap audit 2026-11-29 (read-only, non-sim slice; main `2f143c912`). Player-facing words: this is "Freeze / Heal / Remove" only as spell names, never Classic/Arcade.

| Piece | State | Evidence | Layer |
| --- | --- | --- | --- |
| Self heal ability | exists | `kind: 'heal'` in `src/core/data/abilities-b.ts:118` (fire-heal) and `abilities-c.ts:32` (mycelium-mend); cast in `src/core/sim/systems/abilities.ts:33-38`; AI use `scripted-ai/arcade-kit.ts:38` | sim (done) |
| Heal an ally (bench partner) | missing; designed | `ideas/done/support-bench-heal.md` (slice B, SIM_VERSION bump), parent `backline-support-abilities.md`, needs `hot-dot-abilities.md` | sim |
| Freeze / immobilise the enemy | partial | Snag root exists (`rootUntil`, `src/core/sim/state.ts:59,69`; clear in `systems/arcade/cleanse.ts:29,48`); stun in `systems/arcade/cc.ts:101`; `EntityFlag.frozen` is hit-stop and recovery, not a spell (`arcade/combo.ts:51`). No cooldown ability applies a timed freeze to the foe (`'debuff'` only on projectile ice-blast, `abilities-b.ts:110`) | sim |
| Archon "upkeep shifts to caster" | missing, and out of scope: no upkeep concept in the sim | n/a | drop |
| Remove a summoned piece | missing | no summon entities in the sim (`git grep summon src/core/sim` has no hit); only super `effect` boxes (`arcade/super.ts:223`) | sim, blocked on summons/traps |
| Presentation of root | exists | rope draw `src/game/fx/defence-draw.ts:314`, fx/word `defence-fx.ts:144-153`, refusal line `hud/action-bar-view.ts:360` | presentation |
| Presentation of freeze (ice tint, cue) | missing | no freeze/ice status draw in `src/game/fx` | presentation |
| Presentation of heal (green pulse, cue) | partial | no heal-specific draw found in `src/game/fx`; only announcer `LOW_HEALTH` (`a11y/announcer.ts:144`) | presentation |
| Describe text for the heal kind | exists | `src/core/rules/describe.ts:45` | sim data text |

Summary: only self heal ships. Targeted ally heal, enemy freeze and remove are all sim work; remove has no target to remove until summons or traps exist.

### Follow-up slices

- DONE slice A (2026-11-29, branch heal-freeze-fx-a; heal pulse + chime + "Healed." line via `fx/heal-fx.ts`, ice rim while rooted or stunned; the HEAL word stays the ability cast's own pop; the `iced` look and ccIce cue already existed in cc-fx; `tests/e2e/heal-fx.spec.ts`) (sim: no): Heal and freeze presentation, reuse existing events.
  - Goal: a visible and audible heal cue (green rising pulse on the healed fighter, a soft chime, announcer line "Healed.") and a frozen-look tint plus a hold cue while `ArcadeE.rootUntil`/stun is active, using existing sim reads only (no new events, no sim edit). Respect reduced-motion and high-contrast like `drawRoot`.
  - Files: new `src/game/fx/heal-fx.ts` (+ `heal-fx.test.ts`), wire in `src/game/fx/defence-view.ts`, cue in `src/game/audio/arcade-cues.ts`.
  - Tests: pure model test that a rise in hp on a fighter with no damage event triggers one cue; reduced-motion path draws no particles.
  - Acceptance: `gate:fast`; `pnpm e2e -- <touched spec>`; real-game screenshot of a Mycelium Mend cast.
- CLOSED slice B (dropped 2026-12-23, see the decision below) (sim yes; 2026-12-23 re-measure NO-GO: Nykra +6.9pp 1v1, +1 stalemate, see Progress) (2026-12-10, ideas/done/freeze-rider-ability-dark.md: Kelp Lash row behind FREEZE_RIDER_ENABLED=false; still open: flip the flag, SIM_VERSION bump, goldens, balance). Was: Timed enemy freeze ability, one data row plus a cc.ts hook. Tuning sweep 2026-12-23 (ideas/done/freeze-rider-tuning-measure-1223.md): 22 ticks NO-GO (Nykra +6.5 pp 1v1); 15 ticks passes 1v1 but Nykra -1.1 pp (no effect), 2v2 pending.
  - Goal: a cooldown ability that roots/stuns the foe for a short window (about 40 ticks, estimate), a different pool from Snag (its own immunity so it never chains). Needs a SIM_VERSION bump, goldens and baselines re-recorded with a stated reason, tournament balance check.
  - Files: `src/core/data/abilities-*.ts`, `src/core/sim/systems/arcade/cc.ts`, `rules/describe.ts`.
- slice C ally heal DONE (2026-12-12 tick: `../done/support-bench-heal.md` shipped, AI on, pad row; nothing open there). Remove (sim: yes, blocked): (was: Ally heal is `../done/support-bench-heal.md`.) Remove stays parked until a summon or trap entity exists; file it then.


Remaining: slice B go-live (flip FREEZE_RIDER_ENABLED, SIM_VERSION bump, goldens, balance; the dark row shipped in ideas/done/freeze-rider-ability-dark.md) and slice C (ally heal via ../done/support-bench-heal.md; remove parked until a summon or trap entity exists). Slice A is done.

- MEASURED 2026-12-10 (ideas/done/freeze-rider-golive-measure.md, measurement): freeze rider on vs cc alone moves only Nykra, +3.9pp 1v1 and +4.8pp 2v2, no hero over 5.0pp, verdict GO; pax and morblass miss 40-60% already without it.

- 2026-12-12: ally heal half of slice C ticked (support-bench-heal done). Open: slice B go-live and "remove", waiting on minion kind 6 go-live.

- Triage 2026-12-16 (brainstorm-stale-triage-1216): still open, not closed. Slices A and ally heal are on main (d68a1e10c, 6b6de63cc); slice B go-live and "remove" need sim work (FREEZE_RIDER flag, SIM_VERSION, goldens) or a summon entity.

## Plan (corrected 2026-12-20, archon-freeze-heal-remove-close-1220)

The 2026-12-18 six-slice plan is mostly superseded by the archon-magic M-series (`docs/design/archon-magic.md`, parent `archon-magic-resource.md`):

1. Data slice (`src/core/data/arcade-spells.ts`, `ARCHON_SPELLS_ENABLED`): superseded, now a dead duplicate of `src/core/data/arcade-magic.ts` (`FREEZE_TICKS` 40). See "Dead code" below.
2. Freeze: superseded by M4, commit `db61f1b79` ("Archon magic M4: Freeze"), `src/core/sim/systems/arcade/spell-freeze.ts`, test `spell-freeze.test.ts`. Dark behind the `withMagic` ruleset flag.
3. Remove: superseded by M5, commit `20dedad65` ("Add Remove spell"), `src/core/sim/systems/arcade/spell-remove.ts`. Dark behind `withMagic`.
4. AI and observation: on main as M7b (commit `6730c41e3`, "Arcade magic AI casts"); follow-up test fix `magic-ai-easy-never-test-1219` (merged, `72afa4f0a`). No open idea file.
5. fx labels: M6 HUD orbs (`src/game/hud/magic-orbs.ts`); follow-ups merged (`magic-orbs-rect-wrapped-label-1219`, `69afee64a`). No open idea file.
6. Go-live of the spells: M11 in `docs/design/archon-magic.md`. There is NO separate M11 idea file; it lives in `ideas/brainstorm/archon-magic-resource.md` (M10c verdict NO GO: only pax breaks the 5.0 pp bar) and the retune idea `ideas/brainstorm/magic-retune-gale-lock-cyclonius-pax-1220.md`; also `m10c-magic-recheck-after-static-1219`, `magic-remeasure-2v2-cyclonius-pax-1220`, `archon-magic-review-minors-1219`.

Ally heal ("heal an ally") is done: `ideas/done/support-bench-heal.md`.

Dead code (not removed here; a later code slice): `src/core/data/arcade-spells.ts` and `ARCHON_SPELLS_ENABLED` have no reader outside their own test `src/core/data/arcade-spells.test.ts`; the only doc reference is the `ARCHON_SPELLS_ENABLED` row of `docs/design/dark-flags.md` (line 69), which also names slices 2 to 5. Retire the file, its test and that row together.

Still open and covered by no other idea: slice B go-live, flip `FREEZE_RIDER_ENABLED` (`src/core/data/arcade.ts:467`, Kelp Lash), SIM_VERSION bump, goldens, balance (measured GO in `ideas/done/freeze-rider-golive-measure.md`; dark-flags row line 30). This idea stays in brainstorm for that, plus the dead-code retirement.

Notes: the bench heal already covers "heal an ally". Owner choice on the magic cost is tracked in `archon-magic-resource.md`.

- Progress 2026-12-19 (heal view slice, no code): audited and found the heal presentation already on main since slice A (d68a1e10c): `src/game/fx/heal-fx.ts` (HealWatch, pulse, motes, reduced-motion static ring) wired in `defence-view.ts`, tests `heal-fx.test.ts` and `heal-layer.test.ts`, shot spec `tests/e2e/heal-fx.spec.ts`. The "Presentation of heal: partial" row in the table above is stale. Freeze and remove remain.

- Progress 2026-12-23 (slice B re-measure, NO-GO, no src change): 1v1 16 seeds and 2v2 16 seeds, Arcade, full roster, withCrowdControl forced on via `TTE_SIM_FLAGS` (cc is off by default, so the flag alone changes nothing without it), freeze rider on vs off from copies of the same main (fdd8b4c0e1), Mac. 1v1: Nykra 52.2% to 59.1% (+6.9pp, over the 5.0pp bar; earlier 2026-12-10 run said +3.9pp at a different base); next largest ishimi -1.4, morblass +1.3, cyclonius -1.1, rest under 1pp. 1v1 stalemates 1 to 2 (+1, bar is 0 added), timeouts 0 to 0. 2v2: Nykra 49.5% to 53.3% (+3.8pp), cyclonius 46.7% to 50.3% (+3.6pp), all others 1.7pp or less; stalemates 0 and timeouts 0 both runs. Verdict NO-GO as is; a Kelp Lash freeze needs a shorter `CC_FREEZE_TICKS` or a Nykra counter-nerf, then re-measure. Raw JSON stayed in `.scratch/freeze-rider/` (uncommitted).

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

Claims checked against main (185b3c666). Current: slice B go-live is NO-GO as shipped (Nykra +6.9pp 1v1 at CC_FREEZE_TICKS 22; 15 ticks passes 1v1 with Nykra -1.1pp, 2v2 result aea7034f1 kept the rider off), `FREEZE_RIDER_ENABLED = false` (`src/core/data/arcade.ts:467`). The older "MEASURED 2026-12-10 ... verdict GO" and "Remaining: slice B go-live" lines are superseded by the re-measure and tuning sweep (87c49eb0b, 091061cbe, aea7034f1). Freeze/Remove as magic spells (M4/M5) are on main dark behind `withMagic`. Real next slice: pick a tuned freeze value (the 15-tick 2v2 result, see ideas/done/freeze-rider-tuning-measure-1223.md) and measure it or drop the rider; then retire the dead `arcade-spells.ts`. Both sim-coupled.

## Decision 2026-12-23: freeze rider dropped (freeze-rider-drop-1224)

`FREEZE_RIDER_ENABLED` stays false and no further measurement is owed. The 15-tick 2v2 run already exists (ideas/done/freeze-rider-tuning-measure-1223.md, 16 seeds): max move 2.2 pp, Nykra -1.9 pp in 2v2 and -1.1 pp in 1v1. It is safe but does not buff Nykra, the reason for the rider, and 22 ticks fails 1v1 (+6.5 pp). More seeds could only confirm "safe". `arcade-spells.ts` is already retired (archon-spells-dead-code-retire-1220). Freeze as a player spell continues in archon-magic-resource.

## Outcome

Closed 2026-12-24. Heal shipped (self and bench partner, with fx). The freeze rider was dropped on measurement (see the decision above). Freeze and Remove as player spells continue in the magic orbs slices (magic-measure-golive-1224, magic-m11-flip-1224). Removing a summoned piece waits for summons to exist and gets its own idea then.
