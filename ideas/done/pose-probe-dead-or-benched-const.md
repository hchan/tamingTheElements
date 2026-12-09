---
status: done
sim: no
size: S
added: 2026-12-08
---

# pose-probe: reuse DEAD_OR_BENCHED from pose-layer-consts

`src/game/views/pose-probe.ts` defines a local `DEAD_OR_BENCHED` identical to the export in `pose-layer-consts.ts`. Delete the local one, import it, drop the unused `EntityFlag` import. Acceptance: `const DEAD_OR_BENCHED` appears once in src/game.
