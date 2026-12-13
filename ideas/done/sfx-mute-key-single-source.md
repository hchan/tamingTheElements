---
priority: low
status: done
added: 2026-12-08
---
# sfx-mute-key-single-source

arena-audio.ts imports SFX_MUTE_KEY from ./sfx instead of retyping the localStorage key literal. MUTE_STORAGE_KEY stays as an alias. Pinned by sfx.test.ts (SFX_MUTE_KEY equals MUTE_STORAGE_KEY).

Deviation: literal lives in new src/game/audio/mute-key.ts (sfx.ts re-exports it, arena-audio imports it) because importing ./sfx into arena-audio pulled `window` into the node tsconfig project via tests/repo/tour-store-isolation.
