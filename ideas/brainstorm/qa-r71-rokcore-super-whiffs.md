---
status: idea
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
