---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Optional lazy imports in src/game/app get a rejection handler

Three decoration imports (training hitbox overlay, arcade audio, tour-select enhance) had no rejection handler, so a failed chunk raised an unhandled rejection. Each now continues silently, like key-bindings.ts and training.ts:50.
