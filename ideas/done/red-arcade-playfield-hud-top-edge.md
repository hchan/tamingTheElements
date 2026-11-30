---
status: done
size: S
added: 2026-11-30
---
# gate:commit red: arcade-playfield-hud top edge

Found failing on current main by running `corepack pnpm exec vitest run tests/repo/arcade-playfield-hud.test.ts` (2026-11-30; the 4060 test stage is red, so each is a candidate). Test: `tests/repo/arcade-playfield-hud.test.ts` — "the top edge clears the bars block, the hyper meters and the weather badge plate". Diagnose the cause (read the assertion output), fix the code or the test the right way (never loosen a ratchet without reason, never add to a grandfather list unless the file is genuinely legacy), keep the test green. Files: the test, the offending module/spec. No src/core. No laptop gates; vitest on that test only.

Resolution (2026-11-29): the badge constants BADGE_Y/LABEL_PX/BAR_H moved from fx/weather-view.ts to fx/weather-paint.ts (commits 7dc32775b, 7dcac5f4e, weather-view split). Layout unchanged (plate bottom 200 = PLAYFIELD_INSET_TOP); the test now reads weather-paint.ts.

Resolution (2026-11-29): the badge constants BADGE_Y/LABEL_PX/BAR_H moved from fx/weather-view.ts to fx/weather-paint.ts (commits 7dc32775b, 7dcac5f4e, weather view split). Layout unchanged (plate bottom 200 = PLAYFIELD_INSET_TOP); the test now reads weather-paint.ts.
