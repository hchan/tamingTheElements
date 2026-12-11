---
status: done
sim: no
size: S
added: 2026-12-08
---

# Dead exported types

Remove the four exported types with zero references (`SpriteKey`, `MapSpriteKey`, `BackgroundKey`, `GatewayPhrase`) and add a repo guard that keeps exported types in src/game, src/ui and src/testing referenced.
