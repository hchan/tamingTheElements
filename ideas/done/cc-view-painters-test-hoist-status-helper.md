---
status: done
added: 2026-12-08
sim: no
size: S
---

# cc-view-painters test: hoist status helper

In src/game/fx/cc-view-painters.test.ts hoist `st(id, expireTick)` to module scope, use it in the three visitHero literals, add a `proj(team)` helper for the two RenderProjectile casts. Acceptance: `as unknown as` count drops from 10 to 6 or less; file stays under 381 lines.
