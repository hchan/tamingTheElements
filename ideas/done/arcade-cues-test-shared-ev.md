---
status: done
sim: no
size: S
added: 2026-12-08
---

# arcade-cues.test.ts: use the shared `ev` from the audio testkit

`src/game/audio/arcade-cues.test.ts` defines a local `ev` identical to the one exported from `src/game/audio/arcade-audio-testkit.ts` (tick 100, sourceId 1, seq 0). Import it from the kit, delete the local copy and the `Kind` alias.
