---
status: done
priority: low
added: 2026-12-08
---

# Steer bolt: hero opt-in (Umbrel spore-burst), parked

Parent: [steer-bolt-ai-and-art](../brainstorm/steer-bolt-ai-and-art.md), [archon-projectile-steering](archon-projectile-steering.md) (names no hero; Umbrel's slow spore-burst, 5 px/tick, was the best fit).

## Result: balance NO-GO, parked behind the data field (off)

With `steerEveryTicks: 8, steerMaxTurns: 2` on spore-burst, `balance:compare --ruleset arcade` (measurement): Umbrel 55.6% -> 48.1% (-7.5pp, FAIL beyond 5pp), Morblass 59.0% -> 62.8% (outside 40-60%), Ishimi +2.2pp; Classic unchanged. Not retuned (owner rule). Shipped data keeps the fields off, so there is no sim change, no SIM_VERSION bump and no golden or baseline re-record.
`src/core/sim/systems/arcade/steer-umbrel.test.ts` proves the opt-in works (patched def: bends towards held aim, max 2 turns, straight with none held), and pins that shipped spore-burst is parked. Mutation proof: with the fields removed the opted-in assertions fail.

## Scripted AI

Accepted dodge-by-distance: the AI's straight-shot prediction (`scripted-ai/attack.ts`) is unchanged because a turn-rate of one 45 degree step per 8 ticks (max 2) is slow; the scripted owner's own movement keys would also bend the bolt, which is harmless. Not modelled.

## Remaining

- Re-enable: add the two fields in `abilities-c.ts` (spore-burst) after a gentler rule (for example `steerMaxTurns: 1` or a longer interval) passes balance:compare (1v1 all heroes 40-60%, within tolerance, 2v2), with SIM_VERSION (149 or higher at the time), goldens and baselines re-recorded.
- Renderer: a trail that bends (no art in this slice).
