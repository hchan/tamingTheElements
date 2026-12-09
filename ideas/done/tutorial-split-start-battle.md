---
status: done
sim: no
size: S
added: 2026-12-08
---

# Split startBattle in tutorial.ts

Shorten `mountTutorial` in src/game/app/tutorial.ts, behaviour-preserving: move the scene choice into a top-level `launchScene(drill, step)` and the host/game/overlay build of `startBattle`'s success path into a top-level `bootGame`.
