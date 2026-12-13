---
priority: low
status: done
added: 2026-12-13
---
# sfx-synth-load-retry

If the synth chunk import failed (offline, stale deploy hash), `loading` stayed true and the gesture listeners stayed detached, so the game was silent for the session. The loadSynth catch in sfx.ts now resets `loading` and re-arms the gesture listeners, so the next gesture retries (no tight loop). Sample-load failure behaviour unchanged. makeContext retry bound skipped to keep the change minimal. Pinned by sfx-unlock-failure.test.ts.
