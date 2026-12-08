---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# ACCESSIBILITY.md: pad remap claim and key-binding details are stale

docs/ACCESSIBILITY.md says pad remapping is not offered, lists a fixed 0.4 deadzone, an incomplete reserved-key list and
"(Arcade)" action names. Fix to match src/game/platform/input/pad-bindings.ts, bindings.ts and the pad-bindings screen.
