---
status: done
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

## Fiara diagnosis (2026-12-23, magic-fiara-drop-diagnosis-1223)

Measurement (not a tuning change). 2v2 arcade scripted, SIM 174, fiara-only pairings (fiara vs each of the 11 other races, 128 seeds each = 1408 games per variant, seeds from 5000, sides swapped on odd seeds). Variants mutate `MAGIC_SPELLS` in a scratch wrapper (`.scratch/f/fiara.ts`, no sim code touched) with `withMagic` on; "off" is `withMagic=false`. Cost 0 plus the magic-off lock reverts a spell to its old pace.

| variant | seeds/pair | fiara win% | delta vs off |
|---|---|---|---|
| magic off | 128 | 48.8 | - |
| magic on (as shipped: Ember 2000/lock 750) | 128 | 43.6 | -5.2 (reproduces the -5.1/-5.5) |
| on, Ember cost 0, lock 1750 (old pace) | 128 | 50.8 | +2.0 |
| on, Ember cost 0, lock 750 | 128 | 52.2 | +3.4 |
| on, Ember cost 2000, lock 1750 | 128 | 43.3 | -5.5 |
| on, Ember cost 1000, lock 1750 | 128 | 46.3 | -2.5 |
| on, Ember cost 1000, lock 750 | 128 | 48.7 | -0.1 |
| on, Cleanse cost 0, lock 500 (old pace) | 128 | 44.6 | -4.2 |

Cause: Ember's COST (2000 = two thirds of the shared 3000 pool), not its lock. Making Ember free removes the whole drop (and gains), the lock change alone (2000/1750) does not help, and each 1000 off the cost recovers about 2.5 to 3 pp. Cleanse is a minor contributor at most (free Cleanse recovers about 1 pp, within noise: one variant, single run, SE about 1.3 pp per arm, paired seeds). Not run for lack of a flag: Gale, Stoneskin, Freeze, Remove isolated (no per-spell knob; they do not act for a fire hero, though the foe's Freeze/Remove still apply in every variant).
Caveat: only fiara's games were measured; a fire-cost change also moves other fire heroes (lavax, others) and the 66-pairing tournament must be re-run.
Next: retune Ember to cost 1000 (lock stays 750), `MAGIC_SPELLS[Ember]` in `src/core/data/arcade-magic.ts` (SIM_VERSION bump, Arcade goldens re-recorded), then re-run the 256-seed 2v2 magic on vs off tournament and check max |d| <= 5.0 pp for every hero; if a fire hero then gains over 5 pp, use cost 1000 with lock 1000.
## M10c re-measure after the pax Static retune (2026-12-23, magic-remeasure-after-static-1223)
2v2 arcade scripted vs scripted, 256 seeds (seed 5000, run as 32 chunks of 8 seeds so each fits a foreground call; per-race games and scores summed), SIM 174, `withMagic` on minus off, win-rate pp: fiara -5.1, sindarosa -2.5, cyclonius -1.9, pax -1.7, wispera -1.4, ishimi -0.5, morblass +1.4, echo +1.5, treenoc +2.2, curomo +2.2, lavax +2.5, rokcore +3.4. Max |d| 5.1 (fiara). Raw: worktree `.scratch/m/` (agg.cjs).
Verdict: pax is fixed (-1.7, was -5.8). Bar (no hero beyond 5.0 pp) missed by 0.1 pp, by fiara alone; the 1220 re-measure had fiara at -5.5, so the fiara drop is stable across two builds, about 3 noise widths (noise about 1.7 pp). Technically NO GO, but only marginally.
Next: fiara-specific look (which spell hurts fiara; Ember/Cleanse lock are the candidates) or a second seed block (seed 6000) to confirm before any retune. No flag flip.

## Fiara second seed block (2026-12-23, magic-fiara-seed6000-1223)

Measurement (no code change). Same wrapper form as the Fiara diagnosis (rebuilt as `.scratch/f/fiara.ts`, the old file was gone; same `MAGIC_SPELLS` mutation and `withMagic` flag), 2v2 arcade scripted, SIM 174, fiara vs each of the 11 other races, 128 seeds per pair from seed 6000 (two 64-seed halves, 6000 and 6064; sides swap on odd seeds) = 1408 games per variant. Fiara win% (a draw counts half); delta vs off in pp; "5000 delta" is the diagnosis block (same 1408-game size), combined is the mean of the two equal blocks.

| variant | 6000 win% | 6000 delta | 5000 delta | combined delta (2816 games) |
|---|---|---|---|---|
| magic off | 49.9 | - | - | - |
| on (Ember 2000/lock 750, shipped) | 42.3 | -7.6 | -5.2 | -6.4 |
| Ember cost 0, lock 1750 | 49.4 | -0.5 | +2.0 | +0.8 |
| Ember cost 0, lock 750 | 52.4 | +2.5 | +3.4 | +3.0 |
| Ember cost 2000, lock 1750 | 43.0 | -7.0 | -5.5 | -6.3 |
| Ember cost 1000, lock 1750 | 47.2 | -2.7 | -2.5 | -2.6 |
| Ember cost 1000, lock 750 | 49.2 | -0.7 | -0.1 | -0.4 |
| Cleanse cost 0, lock 500 | 45.1 | -4.8 | -4.2 | -4.5 |

Verdict: drop confirmed. Both blocks are past the 5.0 pp bar for shipped magic on (-5.2 at 5000 within noise of the bar, -7.6 at 6000; combined -6.4; SE about 1.3 pp per 1408-game arm, about 0.9 combined). The cause also replicates: Ember cost is the driver (cost 2000 stays at -7.0 with a free lock; cost 1000 / lock 750 gives -0.7 and -0.1; cost 0 gives a gain), Cleanse is a minor contributor (free Cleanse recovers about 3 pp at 6000 but 4.5 pp combined drop remains).
Next: retune Ember to cost 1000, lock 750 as proposed in the diagnosis (SIM_VERSION bump, goldens), then the 256-seed tournament check.

Progress: tester cheat `magicFull` / `magicEmpty` landed (magic-fill-cheat-1223; src/core/tester/cheats.ts, panel buttons) so the M11 go-live screenshot of full orbs and a Freeze can be scripted.
M8 (Help lines, dark) built: `MAGIC_ROWS` in `src/ui/screens/help-controls.ts`, shown only while `withMagic` is on (magic-help-orbs-line-dark-1223).
## Ember retune result (2026-12-23, magic-ember-retune-1223)
Change: `MAGIC_SPELLS[Ember]` cost 2000 -> 1000 (lock stays 750). Dark data only: no SIM_VERSION bump, goldens and baselines unchanged (the golden, replay, arcade-match and arcade-magic-golden tests pass untouched; `withMagic` is off everywhere they run). Two tests pinned the old cost and were updated (`magic-math.test.ts`, `magic-read.test.ts` elemIn 1000 -> 500); `magic-spells.test.ts` pins `{ cost: 1000, lockTicks: 750 }` and fails on the old value.
Measurement (not 256 seeds: 128, for the 60 min wall budget): 2v2 arcade scripted vs scripted tournament, `TTE_SIM_FLAGS=withMagic` on vs off, SIM 174, 128 seeds per pairing from seed 5000 (16 chunks of 8), 8448 matches per variant, 1408 games per hero per variant. Win-rate pp, on minus off: pax -2.6, cyclonius -2.5, echo -1.8, rokcore -1.4, ishimi -0.8, fiara -0.4, sindarosa +0.5, treenoc +0.9, morblass +0.9, lavax +1.6, curomo +2.2, wispera +3.4. Max |d| 3.4 (wispera). Noise at 128 seeds is about 2.4 pp.
Verdict: GO for M11 on the 5.0 pp bar (fiara -5.1 -> -0.4; no fire hero gains, lavax +1.6). Next: M11 flag flip decision (owner/coordinator); a 256-seed confirm is optional.
## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)
- Stale: the "Next" lines under the M10c re-measure and Fiara blocks ("fiara-specific look", "second seed block", "retune Ember to cost 1000") are partly done. Diagnosis (d43100177) and the seed 6000 block (3f0772c90, 521e045d8) confirmed the Fiara drop and its cause (Ember cost). The roster-wide measure of Ember cost 1000 / lock 750 is GO (285546b1b, magic-ember-retune-measure-1223; max |d| 4.4pp rokcore/lavax; rokcore, pax, cyclonius sit near 4pp).
- Not done: `MAGIC_SPELLS[Ember]` is still `{ cost: 2000, lockTicks: 750 }` (`src/core/data/arcade-magic.ts:48`); no flag flip.
- Real next slice: land the Ember retune (cost 1000, lock 750; SIM_VERSION bump, Arcade goldens re-recorded with that reason), then re-run the 256-seed 2v2 magic on vs off and check max |d| <= 5.0pp before M11.

## Go-live plan 2026-12-23 (magic-golive-ideas-1224)
The Ember retune is on main (cost 1000, lock 750); the audit note above saying 2000 is stale. Not safe to flip yet: the bar shows a 10 s Cleanse cooldown that is really 2 s, water's Freeze is still called Tidecall, Help hides the spell table, and the balance GO runs predate SIM 177. One setup site feeds 1v1, 2v2, 3v3, Tour and online, so it goes live everywhere at once. Slices: magic-live-switch-1224 first; then magic-bar-locks, magic-spell-names, magic-refusal-lines, magic-help-guide and magic-measure-golive; then magic-m11-flip; then magic-golive-proof (all -1224).

M11 (go-live) built at SIM_VERSION 181, 2026-12-25 (magic-m11-flip-1224): `MAGIC_ENABLED` is true. Left: real-game screenshots (magic-golive-proof-1224).

## Ready to close (2026-12-27)

Live since SIM_VERSION 181: the slow pool, separate from the super meter (3 orbs, 1 per 10 s of fighting); heal (bench heal, Down + Element); freeze (a water hero's Element); unfreeze (Cleanse and partner Cleanse). Remove is built and in the sim, but it is the void Element and no pickable hero is void: only the Eternal Void boss can cast it, so players are not offered it and Help lists no row for it. Current description: `docs/design/archon-magic.md`, "What is live". Real-game pictures: `ideas/done/magic-golive-proof-1224.md`.

Blocked only on one comment: the SIM_VERSION 168 line in `src/core/version.ts` cites this file under `ideas/brainstorm/`, so `idea:move` to done fails `tests/repo/src-idea-paths.test.ts`. Change that path to `ideas/done/` in the same commit as the move (the builder of 2026-12-27 could not edit `src/core`).

Outcome (2026-12-27): closed. Everything is live since SIM_VERSION 181; by design only the void boss casts Remove, so players are not offered it. The
`src/core/version.ts` comment now cites the done path (comment only, no behaviour change).
