---
status: done
sim: no
size: S
added: 2026-12-08
---

# clamp01 in bars and audio

Replace the inline `Math.min(1, Math.max(0, x))` in `fraction` (src/game/hud/bars.ts) and `setBusVolume` (src/game/audio/audio-manager.ts) with `clamp01` from src/game/views/clamp01.ts. Leave `clampFraction` (NaN as 1), platform/volume-setting.ts and fx/ability-smooth.ts alone.
