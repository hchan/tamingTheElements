---
status: done
added: 2026-11-28
sim: no
size: small
---

# Ease the downed rise instead of snapping upright

After downed ends, the `rise` beat in `src/game/views/cc-pose.ts` is still clamped to 5 degrees, so the hero snaps upright from the 75 degree tip. Ease the rise from the 75 degree tip back to 0 over the rise beat. Add a unit test for the eased angle (start, middle, end of the beat), plus a real-game screenshot via `cc-fx-shot.spec.ts`. The shot crop is centred on the feet, so the lying body sits at the right edge; widen the crop.

Follow-up from cc-pose-wiring (shipped, merge 226accf2c).

Shipped: 2026-11-28, rise beat eases from the 75 degree downed tip to 0 (smoothstep, past the generic clamp); downed shot crop widened; downed-rise-mid shot added (branch downed-rise-ease).
