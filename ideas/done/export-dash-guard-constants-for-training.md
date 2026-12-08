---
status: done
added: 2026-11-29
sim: no
size: S
---
# Export Dash and Guard phase constants from src/core/index.ts

Training frame data (training-frame-data-dash-guard) mirrors the Dash and Guard phase constants as `DASH_PHASES` / `GUARD_PHASES` in `src/game/app/training-frame-data.ts`, pinned by literals in a test. If the sim changes them the test will not notice.

Do: append-only export of the constants from `src/core/index.ts` (shared file, one builder), import them in training-frame-data.ts, drop the mirror and the literal pin.
Files: src/core/index.ts, src/game/app/training-frame-data.ts, its test. No sim behaviour change (re-export only).

Done 2026-11-29: DASH_INVULN_FROM/TO, DASH_RECOVERY_TICKS, PARRY_TICKS, PARRY_LOCK_TICKS re-exported (append-only) from src/core/index.ts; mirror and literal pin removed; test reads the real constants. Gate: gate:commit red only on tests/repo/touched-specs.test.ts "has few orphans" (6 > 5), which also fails on unmodified main; 12472 other tests, lint, typecheck, depcruise pass.
