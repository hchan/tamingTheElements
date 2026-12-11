---
status: done
sim: no
size: S
added: 2026-12-08
---

# Audio: one source for WAVES and NOISE

`WAVES` and the noise index were defined in both src/game/audio/element-sfx.ts and arcade-cues.ts. Define both in white-noise.ts (already shared by both lazy chunks, imports nothing); element-sfx imports them, arcade-cues re-exports them so arcade-audio.ts is unchanged.
