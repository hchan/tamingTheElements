---
status: done
sim: no
size: S
added: 2026-12-08
---
# tag-fx bench bar magic numbers

In src/game/hud/tag-fx.ts the bench-bar x expression `506 - 4 - 60 - i * 64` appears twice, with bare `1280` and `640`. Export `PILL_X0` from slim-hud.ts, add a pure `benchLeftX(i)` with named consts, and use `LOGICAL_WIDTH` from `../boot/viewport`. Output values must not change (tag-fx.test.ts pins them).
