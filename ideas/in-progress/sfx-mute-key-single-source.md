---
priority: low
status: in-progress
---
# sfx-mute-key-single-source

arena-audio.ts imports SFX_MUTE_KEY from ./sfx instead of retyping the localStorage key literal. MUTE_STORAGE_KEY stays as an alias. Pinned by sfx.test.ts (SFX_MUTE_KEY equals MUTE_STORAGE_KEY).
