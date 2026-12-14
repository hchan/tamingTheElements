---
status: done
added: 2026-12-14
sim: no
size: S
priority: low
---

# Test probe for the hero shade filter state, and a clearer frost-shard shot

files: src/game/views/pose-layer.ts, src/game/platform/test-hook.ts, tests/e2e/pseudo3d-hero-effects.spec.ts

goal: tests/e2e/pseudo3d-hero-effects.spec.ts cannot assert "no hero image has an active shade filter at rest" because no probe exposes `HeroShade` state (a luma compare of a crop fails: the camera and arena move between shots). Add `sheets().characters[].shaded: boolean` (filter active) and assert it is false at rest and true on a super and mid turn flip. Also frame the frost shatter shots on the shard anchor so the 6 chips read clearly (the current crop shows the frozen hero but the shards are tiny), and add the frost rim glow shot once src/game/fx/frost-rim.ts is on main.
