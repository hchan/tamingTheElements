---
status: done
added: 2026-11-29
---

# Red: combo-super-cutin.spec.ts timed out at 60 s on the PC

Symptom: `page.evaluate: Test timeout of 60000ms exceeded` at the big evaluate (300-tick loop awaiting a frame per tick).

Cause (measured, not load): the spec was written the same day as the v117 stun nerf (2026-11-26). It charged for 20 ticks while the foe was not yet
pinned in reach, so the arrival hit never landed, the combo never reached 3 hits, and the loop ran all 300 ticks with one SwiftShader frame each
(about 100+ ms under PC load) until the 60 s timeout. With a longer timeout it would then have failed on the missing counter. A second defect hid
behind it: the super was cast straight after the last swing (not accepted), and the cinematic code loads async on the first super, so the single
`superFx()` probe could not see the band.

Fix (tests/e2e/combo-super-cutin.spec.ts only): pin the foe at 780,380 before the charge and charge until its hp drops (as combo-anchor.spec.ts does);
step the sim and draw one frame per 3 ticks; assert the hit count with a message; let the swing recover (30 ticks) and cast the super at meter 1000 as
arcade-super.spec.ts does; poll (expect.poll, with a message) for the cut-in band instead of one probe; test timeout 180 s. Long gate, visual, about 13 s.
