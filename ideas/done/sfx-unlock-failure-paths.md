---
status: done
added: 2026-12-08
---
# sfx-unlock-failure-paths

sim: no, size: S (audio only).

Test the failure paths of the gesture unlock in `createSfx` (src/game/audio/sfx.ts): rejected resume, rejected
loadSynth, throwing storage, dispose before load, and a resume that throws synchronously (fix: try/catch around the
call so unlock cannot throw). Tests in src/game/audio/sfx-unlock-failure.test.ts.
