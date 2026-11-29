---
status: done
added: 2026-11-28
---
# Floor hero-contrast test

Goal: a repo test that decodes public/assets/img/arenafloor.png (8-bit palette atlas, one 1920 x 536 floor per stage, order fire, water, earth, air per tools/assets/stage-gen/arena-floor.py) with node zlib and asserts each floor's mean RGB is within a documented band, so a regeneration cannot silently wash a floor out.

Files: tests/repo/arena-floor-contrast.test.ts (constants in one place, labelled measurement).

Measured means (2026-11-28, main before the lava-floor-darker change): fire 41.4, water 94.6, earth 58.8, air 112.0. Fire is capped from above only (+5); the darker lava floor is about 27.6, so lower the fire constant once that change is on main.

Accept: test green, eslint, typecheck. No sim, no src/core, no browsers.

Done: 8ce086f52
