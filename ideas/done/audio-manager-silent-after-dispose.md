---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# AudioManager: silent after dispose

`dispose()` disconnects the buses, but `consume()`, `playSfx()` and `updateDuck()` still run, so late events in the teardown frame create buffer sources and call `start()` on disconnected buses. Return early when disposed.
