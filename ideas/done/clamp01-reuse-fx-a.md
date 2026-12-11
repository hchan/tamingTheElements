---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse clamp01 in src/game/fx (batch A)

`clamp01` is exported from `src/game/views/pose-math.ts`. Replace inline `Math.min(1, Math.max(0, X))` and `Math.max(0, Math.min(1, X))` with it, and delete identical local copies, in frost-view, super-burst, hyalia-zephra-abyssor-fx, ability-aura, clash-view, rope-arcs, defence-fx, super-cinematic and cutin-gate. Behaviour identical (NaN passes through in both forms).
