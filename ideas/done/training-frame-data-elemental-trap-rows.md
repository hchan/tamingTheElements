---
status: done
priority: low
added: 2026-12-10
---

# training frame data elemental trap rows

LastCastTracker (src/game/app/training-frame-data.ts) now also watches bar.elemental.readyTick (label = the elemental name, keyed by character id so a tag swap is a first sight; startup 0 and startupKnown false, active = buff length from activeUntil, recovery = the rest of the cooldown) and bar.trap.readyTick (label Trap, startup = TRAP_ARM_TICKS, recovery = the rest). Tests in src/game/app/training-frame-data.test.ts fail with the tracker change reverted. No src/core change.
