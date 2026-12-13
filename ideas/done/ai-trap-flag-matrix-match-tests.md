# AI trap flag matrix over stepped matches (slime, leech, flutter, tusks, devil)

status: done
added: 2026-12-10
priority: medium

New file `src/core/agents/scripted-ai/arcade-trap-flag-matrix-match.test.ts` (test only, no shared file touched). For each of the five
dark slot-3 heroes, over a stepped Arcade 1v1: (a) sim flag on + AI flag off, and AI on + sim off: the AI never plants; (b) both on: a
plant command is issued within the window, castTrap (sim flag passed through its optional trailing argument) lands the trap that tick, and
its life and cooldown match the hero's dark constants; (c) own trap live: no plant command while it stands with the cooldown cleared each
tick, and the rule is probed directly on the live state (false with the own trap, true without); foe guarding: no plant.

Mutation proofs (each reverted): AI flag ignored -> the sim-on/AI-off test fails for all five ("expected 1 to be +0"); sim flag ignored ->
the AI-on/sim-off test fails for all five; own-trap clause removed -> the (c) own-trap test fails for all five; guard clause removed ->
the guard test fails for leech, flutter, tusks, devil; castTrap sim flag dropped -> (b) fails for leech, flutter, tusks, devil.

Gaps left:
- Slime guard test is shadowed (removing the rule's guard clause alone does not make the AI plant: something else holds it back).
- Slime (b) cannot see the sim flag: its cast equals the generic Puddle's (life 250, cooldown 500); the flag only changes stepTraps (sticky floor).
- The sim flag seam is castTrap's trailing arguments called by the test; step's own trap pass reads the dark defaults, so the AI's plant
  command is stripped (`cmd & ~Cmd.trap`) before step. A full end-to-end run with the real flags on needs a flags seam in step (not added).
