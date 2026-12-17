---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Split fx painter tests (split-fx-painter-tests-1217)

Split `src/game/fx/cc-view-painters.test.ts` (403 lines) and `src/game/fx/trap-paint.test.ts` (388 lines) into files under 250 lines, with shared fixtures in `cc-view-painters-testkit.ts` and `trap-paint-testkit.ts`. No assertion changes.

- `cc-view-painters.test.ts` (189): drawLines, drawCrack, drawRing, drawPuff. `cc-view-status.test.ts` (131): status/team read-outs, visitHero, resetCcPaint.
- `trap-paint.test.ts` (186): dispatch, arming, states, accents, colours. `trap-paint-moth.test.ts` (182): Ember Moth and signature painter hook-ups.
- Passing count before and after: 58 (2 files before, 4 files after). Typecheck, eslint and tests/repo repo-map and no-dom pass.
- Not done: `docs/REPO-MAP.md` line 108 does not list the new files (shared file, left to the REPO-MAP owner).
