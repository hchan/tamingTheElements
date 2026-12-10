---
status: done
added: 2026-12-10
---

# Power points model (slice H core)

Pure core of [archon-power-points](../brainstorm/archon-power-points.md): `src/core/board/power-points.ts` with `power-points.test.ts`.

What shipped: six points (three point-reflected pairs, one pair on each of rings 1 to 3) picked with `seedSfc32`; perk per element (fire and air one extra reach, water and earth 10% heal, never a fight modifier); `holdsAllPoints` win check. Not wired into `board.ts` or `index.ts`. No sim change.
