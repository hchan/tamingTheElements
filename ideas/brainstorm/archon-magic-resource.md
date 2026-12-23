---
status: idea
added: 2026-11-12
sim: yes (new state field, SIM_VERSION bump) | size: big | blocked-by: none (design decided 2026-12-14, owner delegated design decisions, see docs/design/archon-magic.md)
priority: medium
---

# Magic resource separate from meter

Source of the idea: Archon II. A slow-regenerating magic pool for spells (heal, freeze, unfreeze, remove) distinct from the super meter. Spend it on utility so the super stays a payoff.

Progress: slice M1 (data + pure math) has landed: `src/core/data/arcade-magic.ts`, `src/core/sim/systems/arcade/magic-math.ts` (archon-magic-data-math).

M2a: built on branch worktree-agent-a7cd0ec64d1f22299 (SIM_VERSION 168): dark `withMagic` flag, `ArcadeT.magic` (ARCADE_T 27), Arcade goldens re-recorded with inputs and events unchanged. M2b built (regen + reset, `systems/arcade/magic.ts`, slice M2b built). M3 (spend gates) built (slice M3 built): self and partner Cleanse, Ember/Gale/Stoneskin and bench Heal pay via `trySpell` under `withMagic`; water's elemental stays free until M4. M4 (Freeze) built (slice M4 built): `systems/arcade/spell-freeze.ts`, water + `withMagic` casts Freeze in `elemental.ts` (2000 orbs-worth, lock 500, 40-tick root written like `snagHit`; refusals spend nothing). M5 (Remove) built (slice M5 built): `systems/arcade/spell-remove.ts`, void + `withMagic` casts Remove in `elemental.ts` (1000, lock 100, nearest foe trap entry within REMOVE_RANGE Manhattan, ties to the lowest index; refusal spends nothing, press kept). Next: M7.

## M10c result (2026-12-19, coordinator-run, 2v2 arcade scripted, 256 seeds)

Magic on minus off, win-rate pp per hero (`.scratch/m10c/cmp2.cjs s256-0.json s256-1.json`):
pax -5.8, curomo +5.0, rokcore +4.3, fiara -3.8, cyclonius -3.6, morblass +2.7, lavax +2.6, sindarosa -2.3, ishimi -2.3, echo +2.2, treenoc +1.7, wispera -0.7. Max |d| 5.8.

Verdict: NO GO for M11 (bar: no hero beyond 5.0 pp). Only pax breaks the bar; curomo sits on it. The 64-seed off-vs-off noise floor was 3.3 pp, so at 256 seeds about 1.7 pp: the pax drop is real.
Next: re-run magic on vs off after the pax static retune (pax-2v2-hot-dot-retune) lands, since pax is being retuned separately; if pax still drops more than 5 pp, tune the spell that hurts pax most (Gale and Cyclonius were the suspects). No flag flip.

## M10c re-measure after the pax Static retune (2026-12-23, magic-remeasure-after-static-1223)

2v2 arcade scripted vs scripted, 256 seeds (seed 5000, run as 32 chunks of 8 seeds so each fits a foreground call; per-race games and scores summed), SIM 174, `withMagic` on minus off, win-rate pp: fiara -5.1, sindarosa -2.5, cyclonius -1.9, pax -1.7, wispera -1.4, ishimi -0.5, morblass +1.4, echo +1.5, treenoc +2.2, curomo +2.2, lavax +2.5, rokcore +3.4. Max |d| 5.1 (fiara). Raw: worktree `.scratch/m/` (agg.cjs).

Verdict: pax is fixed (-1.7, was -5.8). Bar (no hero beyond 5.0 pp) missed by 0.1 pp, by fiara alone; the 1220 re-measure had fiara at -5.5, so the fiara drop is stable across two builds, about 3 noise widths (noise about 1.7 pp). Technically NO GO, but only marginally.
Next: fiara-specific look (which spell hurts fiara; Ember/Cleanse lock are the candidates) or a second seed block (seed 6000) to confirm before any retune. No flag flip.
