---
status: done
sim: no
size: S
added: 2026-12-08
---

# BAND_KEY for the writers

Switch the raw `'tte.band'` writers in `src/game/fx/super-view.ts` and `super-view-parts.ts` to `BAND_KEY` from `../hud/banner-lanes`.

Result: already done on main by band-key-constant-reader (`grep` finds the literal only in banner-lanes.ts and a test). No code change.
