---
status: done
priority: high
sim: no
added: 2026-12-14
---

# Draw heroes facing the foe while stunned, guarding or dashing after a cross-up (view only)

Proven by the probe (src/core/sim/systems/arcade/aim-crossup.test.ts, merged): when the foe crosses over, stun, guard, dash and charge leave the aim pointing AWAY (aim east while the foe is west) until the state ends; a free hero re-aims the same tick. This is the likely cause of the owner report 'heroes facing the wrong way'. Decision (coordinator, 2026-12-14): fix the DRAWING only, not the sim aim (no goldens, no SIM_VERSION; the aim also drives shots and knockback, which stays as is).

files: src/game/views/pose-layer.ts (face = ar.aim(c.id) at about line 240), src/game/views/pose-frames.ts if needed, a new small helper src/game/views/foe-facing.ts and its test. Goal: when the character cannot act (stunned, guarding, dashing or charging; read the same flags the sim uses via the render character or view.arcade()), draw the side toward the nearest living foe by x (when dx is nonzero), keep the last drawn side at dx=0. Leave held-diagonal retreat facing alone. Acceptance: unit test with a crossed-over stunned hero drawn toward the foe, free hero unchanged; pose-layer tests green; one real-game screenshot via the e2e router of a stunned hero after a cross-up (copy the e2e ran on line). Do not edit native-facing.ts or src/core.
