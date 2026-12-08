---
status: in-progress
priority: low
added: 2026-12-08
sim: no
size: S
---

# fx-int-hash-single-source

`mix` in terrain-stage-layout.ts and `hash01` in grim-fx.ts were the same integer hash. Moved the core into the leaf src/game/fx/int-hash.ts (`hashU32`, `hash01`); grim-fx re-exports hash01.
