---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# New game: a failed save is ignored

src/game/app/flow.ts newGameScreen calls `store.save(...)` and navigates to the garrison without checking the Result, without a catch and without checking the screen is still mounted. Fix: navigate only on an ok result while mounted; show an error screen on failure; catch rejections.
