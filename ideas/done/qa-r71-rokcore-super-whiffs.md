---
status: done
sim-blocked: yes (idea-b39)
added: 2026-11-16
---

# QA r71: Rokcore's super whiffs at range

Rokcore's super can miss a foe standing at range, so the full meter is spent for nothing. Sim/balance question, not a view bug: check the super's reach against the arena width and the AI's spacing, and decide whether to lengthen it, add tracking or leave it as a read-the-range cost. Found while checking the super name band (SUPER-BAND-1, QA r71 item 3).

## Status (idea-b39): sim-blocked

Not fixed on main. Any change (longer reach, tracking, a bigger ring) edits `src/core/data/arcade-supers.ts` and `src/core/sim/systems/arcade/super.ts`, so it needs a SIM_VERSION bump, goldens and balance. Waits for the post-push sim window. Not edited in this pass.

## Evidence (read-only, main at 31311397)

- Rokcore's super is the Quake shape (`RACE_SUPERS.rokcore`, "MOUNTAIN BREAKER"): `QUAKE` has `size: 160`, `scalePm` 1000 (from `NONE`), rings `SUPER_QUAKE_RING_PX` = [160, 320, 480] at every 6 ticks (hits at +0/+6/+12, active 18).
- Ring side = `floor(ring * scalePm / 1000) + max(0, casterW - CHARACTER_WIDTH)` (`quakeRingSide`). Rokcore is 160 px wide, `CHARACTER_WIDTH` is 80, so the rings are 240 / 400 / 560 px, centred on the caster.
- Reach past the caster's edge (estimate from that arithmetic): ring 0 about 40 px, ring 1 about 120 px, ring 2 about 200 px. A foe further off than that when a ring spawns is never overlapped.
- The box is re-placed on the caster at each ring tick with no tracking, so a foe who stays at range takes no hit. This matches the QA note's "whiffs at range".
- Discrepancy to check on a replay: the QA note says "with a translucent caster". Rokcore has no translucency (its own super has `armourTicks: 100`, no `translucentTicks`). Translucency belongs to Phantom Squall (Echo). Treat the translucency detail as unverified.
- Not checked: the arena width against the 200 px reach, and the scripted AI's spacing (`src/core/agents/scripted-ai/arcade-ai.ts`). Both are needed before deciding lengthen vs track vs keep as a range cost.
- Test run: `tests/repo/ideas-queue.test.ts` shows only the 2 known failures (rig-gen-shared-palette link, harden-elemental-shown status).

## Decision needed (sim owner)

Keep Mountain Breaker as a close-range cost (document it, no change), or extend it (ring 2 side or a per-ring track to the victim). Either needs a stated reason and a SIM_VERSION bump.

## M2 measurement (2026-11-28, SIM_VERSION from main at 4b3a87b3, level 1, idle victim)

Source: `tsx tools/sim/super-timing.ts --gaps 0,100,200,300,400,500 --json` (every caster, victim rokcore) plus a fine run `--gaps 0,40,80,100,120,140,160,180,190,199,200`. Gap is edge to edge in px; numbers are percent of the victim's max life. Label: measurement (scratch JSON in the worktree `.scratch/m2/`, not committed).

| Caster | gap 0 | 100 | 200 | 300-500 |
|---|---|---|---|---|
| rokcore | 54.6 (3 hits) | 44.2 (2) | 0 (whiff) | 0 |
| pax | 52.5 (3) | 41.7 (2) | 29.8 (1) | 0 (whiff from 300) |
| treenoc | 48.8 (3) | 39.5 (2) | 0 | 0 |
| cyclonius, echo, wispera | 55.0 (6) | 55.0 (6) | 0 | 0 |
| curomo, ishimi, morblass | 38.8-41.2 (1) | same | same | same (first hit later with gap) |
| fiara, lavax, sindarosa | 51.1 (5) | 51.1 | 51.1 | 51.1 (reach the whole row) |

Rokcore by gap (fine run): 0 px 3 hits 54.6; 40-100 px 2 hits 44.2; 120-199 px 1 hit 32.6; 200 px and beyond 0 hits. The step edges sit at about 40, 120 and 200 px, matching the ring arithmetic above (rings reach roughly 40/120/200 px past the caster edge). Treenoc has the identical edges (29.1 at 120-199 px, 0 at 200); pax reaches one ring further.

AI cast gap: `superFacing` (`scripted-ai/arcade-steer.ts`) returns 0 unless the foe overlaps the last ring's square, so the scripted AI never presses the super at gap 200 px or more. Its cast gap is therefore 0-199 px, where the super always lands at least one ring: worst case 32.6 percent (60 percent of the point-blank 54.6), the same ratio as treenoc (60 percent) and pax at its worst in-reach gap (57 percent). Hard also casts on a rooted foe, through the same `superFacing` guard.

### Verdict: KEEP

Rokcore's land rate at AI cast gaps stays inside the spread of the Quake supers (treenoc identical, pax slightly better). The whiff only appears when a human casts beyond 200 px against a foe who stands still, which is the "read the range" cost this idea allows, and a moving foe is an unmeasured further factor (the probe uses an idle victim, so it overstates hits). Slice S4 (ring-scale extension, SIM_VERSION bump) is not justified by these numbers; skip it. Reopen only if a live QA run shows AI casts whiffing, since the guard says they cannot at rest.

Shipped: eefe6278c Merge Merge Rokcore super keep verdict (qa-r71-rokcore-super-whiffs)
