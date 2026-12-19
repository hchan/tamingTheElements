---
status: idea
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
- OPEN slice B (sim yes) (2026-12-10, ideas/done/freeze-rider-ability-dark.md: Kelp Lash row behind FREEZE_RIDER_ENABLED=false; still open: flip the flag, SIM_VERSION bump, goldens, balance). Was: Timed enemy freeze ability, one data row plus a cc.ts hook.
  - Goal: a cooldown ability that roots/stuns the foe for a short window (about 40 ticks, estimate), a different pool from Snag (its own immunity so it never chains). Needs a SIM_VERSION bump, goldens and baselines re-recorded with a stated reason, tournament balance check.
  - Files: `src/core/data/abilities-*.ts`, `src/core/sim/systems/arcade/cc.ts`, `rules/describe.ts`.
- slice C ally heal DONE (2026-12-12 tick: `../done/support-bench-heal.md` shipped, AI on, pad row; nothing open there). Remove (sim: yes, blocked): (was: Ally heal is `../done/support-bench-heal.md`.) Remove stays parked until a summon or trap entity exists; file it then.


Remaining: slice B go-live (flip FREEZE_RIDER_ENABLED, SIM_VERSION bump, goldens, balance; the dark row shipped in ideas/done/freeze-rider-ability-dark.md) and slice C (ally heal via ../done/support-bench-heal.md; remove parked until a summon or trap entity exists). Slice A is done.

- MEASURED 2026-12-10 (ideas/done/freeze-rider-golive-measure.md, measurement): freeze rider on vs cc alone moves only Nykra, +3.9pp 1v1 and +4.8pp 2v2, no hero over 5.0pp, verdict GO; pax and morblass miss 40-60% already without it.

- 2026-12-12: ally heal half of slice C ticked (support-bench-heal done). Open: slice B go-live and "remove", waiting on minion kind 6 go-live.

- Triage 2026-12-16 (brainstorm-stale-triage-1216): still open, not closed. Slices A and ally heal are on main (d68a1e10c, 6b6de63cc); slice B go-live and "remove" need sim work (FREEZE_RIDER flag, SIM_VERSION, goldens) or a summon entity.

## Plan (2026-12-18)

Slices:

1. Data (done in this slice): `src/core/data/arcade-spells.ts`, dark flag `ARCHON_SPELLS_ENABLED`, constants (all estimates) and the pure `freezeInRange` and `nearestFoeTrap`. Nothing reads it yet.
2. Freeze on water's elemental slot, dark. It shares Snag's `rootImmuneUntil`. A refusal keeps the press and does not stamp the cooldown.
3. Remove on void's elemental slot, dark. It exports `endTrap` from trap.ts and shares one helper with trap-minion.
4. AI and observation, dark.
5. fx labels.
6. Go-live: flip the flag, SIM_VERSION bump, goldens, a 64-seed balance check; GO only if no hero moves more than 5 pp.

Notes: the bench heal already covers "heal an ally". Owner choice still open: the magic cost, against docs/design/archon-magic.md points 5 and 12.

- Progress 2026-12-19 (heal view slice, no code): audited and found the heal presentation already on main since slice A (d68a1e10c): `src/game/fx/heal-fx.ts` (HealWatch, pulse, motes, reduced-motion static ring) wired in `defence-view.ts`, tests `heal-fx.test.ts` and `heal-layer.test.ts`, shot spec `tests/e2e/heal-fx.spec.ts`. The "Presentation of heal: partial" row in the table above is stale. Freeze and remove remain.
