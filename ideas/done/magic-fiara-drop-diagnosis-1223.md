---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Diagnose which Archon-magic spell drops fiara

2v2 arcade scripted, 256 seeds at SIM 174: magic on vs off drops fiara 48.9 -> 43.8 (-5.1 pp, bar 5.0); the 1220 re-measure had -5.5. Candidate causes named in archon-magic-resource.md: Ember, Cleanse lock. Measure only (no sim code, no tuning): fiara-only pairings with one spell's cost/lock reverted per variant, append a "Fiara diagnosis" section to ideas/brainstorm/archon-magic-resource.md.

Outcome: cause is Ember's cost (2000 of a 3000 pool), not its lock; Ember cost 1000 / lock 750 brings fiara to -0.1 pp vs off. Table and proposed retune in ideas/brainstorm/archon-magic-resource.md (Fiara diagnosis).
