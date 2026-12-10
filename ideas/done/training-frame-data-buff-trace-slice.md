---
status: done
priority: low
added: 2026-12-10
---

# training frame data buff trace slice

tools/gen/gen-frame-trace.ts now records a `buff` tick per trace row (first tick a status appears on the caster, else the slot cooldown starts) for casts with no spawn and no hit; the readout uses it as the measured startup. 8 buff moves covered (adrenaline, fireDance, fireHeal, moltenHide, myceliumMend, rockArmour, skitter, translucentFlame); all measure 0 ticks. No src/core change, no flag.
