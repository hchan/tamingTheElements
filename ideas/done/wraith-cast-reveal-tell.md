---
status: done
added: 2026-11-30
sim: no
size: S
---
# Wraith reveal tell while casting or hit (archon-wraith-invisible slice)
A translucent hero draws at alpha 0.85 while EntityFlag.frozen is set (melee cast recovery or hit freeze), via ghostAlpha in src/game/views/shimmer.ts.
View only; ranged casts do not set frozen (known gap). AI not seeing through the shimmer stays a sim slice.
Screenshot owed (status-fx.spec.ts veiled Echo) when the PC short lane is idle.

## Findings

- 2026-11-30: code slice done (ghostAlpha, SHIMMER_REVEAL, character-view, test). Screenshot owed: see [wraith-veiled-echo-shot](../in-progress/wraith-veiled-echo-shot.md).
- 2026-11-30: merged by b507dae7f.
