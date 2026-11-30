---
status: done
added: 2026-11-30
sim: no
size: small
parent: pseudo-3d-ability-and-status-animations
---
# Turn-around card flip
Heroes mirror instantly when facing changes. Add a view-only card flip: X scale dips to 0.2 and back over about 90 ms. Pure tracker `src/game/views/turn-flip.ts` (+ test), applied in `pose-layer.ts` to `p.sx`. Off under reduced motion. Needs a real-game screenshot. No src/core.
