---
status: done
added: 2026-11-27
priority: medium
---

# Ouroth Wyrm Coil misses a foe fully inside the caster's body

MEASUREMENT (Arcade only, Ouroth vs Pax repro, 4 ticks, caster 200 px wide, foe 80 px): Wyrm Coil HITS for foe-edge offsets +60..-60 px from the caster's facing edge and MISSES at -80..-200 px (foe fully inside the body). At -220 px and beyond it hits again, probably body push-out.

Cause: `directionalBox` in `src/core/melee.ts` starts the box at the caster's right edge. Most directional melees share it.

Candidate fix: an Arcade-only `backPx` on the def (for example 100 for wyrm-coil); in `castMelee` do `x -= backPx; w += backPx`, gated on `isArcade`. Needs a SIM_VERSION bump (123) and a golden/baseline re-record.

Decision: parked as low value (full overlap is rare, bodies push apart). Do it only if QA sees it in play. Classic cannot pick Ouroth.

## Closed 2026-12-08

Closed by the sim planner review: stale or superseded (morblass folds into arcade-2v2-life-refit-after-stun-v124; life-equalise is the owner's call and its numbers predate v120; the ouroth coil case is moot once hero push-apart lands).
