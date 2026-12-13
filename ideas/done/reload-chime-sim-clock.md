---
status: done
added: 2026-12-13
priority: medium
---

# Reload chime on the sim clock

The "elemental ready again" chime was armed and checked against the audio clock (`synth.currentTime`), which keeps running
through pause and in hidden tabs, so cast, pause 35 s, resume chimed while the elemental was still on cooldown.

Fix: `ReloadChime` now counts sim ticks (`ELEMENTAL_READY_TICKS`, pinned to `ELEMENTAL_COOLDOWN_TICKS`), armed with the cast
event's tick and checked against a tick provider (`simTick`, passed from `arcade-setup.ts` as `() => v.tick`; falls back to the
newest event tick when none is given). Tests: `reload-chime.test.ts`, `arcade-audio.test.ts`, `arcade-audio-cues.test.ts`.
