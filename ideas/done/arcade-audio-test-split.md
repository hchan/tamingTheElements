---
status: done
added: 2026-12-08
sim: no
size: S
---

# arcade-audio-test-split

Move low-life heartbeat, music ducking, sudden-death sting and reload chime describes (lines 274-353 and 386-end) of arcade-audio.test.ts into arcade-audio-cues.test.ts; share fakes via a small helper only if both need them.

Files: src/game/audio/arcade-audio.test.ts, src/game/audio/arcade-audio-cues.test.ts
Test: both files, tests/repo/test-file-size.test.ts
Acceptance: test count unchanged; each file under 300 lines
