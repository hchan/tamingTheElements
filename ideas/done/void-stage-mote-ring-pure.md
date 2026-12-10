---
status: done
sim: no
size: S
added: 2026-12-08
---

# void-stage mote and ring maths out of mountVoidStage

mountVoidStage in src/game/views/void-stage.ts is over the 70-line function limit. Move the per-frame mote and ring maths into a Phaser-free src/game/views/void-stage-motion.ts (`voidMote`, `voidRing`, caller-supplied `out`, no per-frame allocation) with a unit test; build moves to module scope. Behaviour unchanged.
