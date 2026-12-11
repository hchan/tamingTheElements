---
status: done
added: 2026-12-08
sim: no
size: S
---

# Training page: split view trackers out of createTrainingPage

`createTrainingPage` in `src/game/app/training.ts` is long. Move the keys display DOM (`buildKeysDisplay`) and the arenaView callback body (`attachViewProbes`: cast and combo trackers, hitbox overlay, update listener) to top-level functions. Behaviour-preserving; existing dom tests pass unchanged.
