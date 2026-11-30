---
status: idea
added: 2026-11-29
sim: no
size: S
---
# Export Dash and Guard phase constants from src/core/index.ts

Training frame data (training-frame-data-dash-guard) mirrors the Dash and Guard phase constants as `DASH_PHASES` / `GUARD_PHASES` in `src/game/app/training-frame-data.ts`, pinned by literals in a test. If the sim changes them the test will not notice.

Do: append-only export of the constants from `src/core/index.ts` (shared file, one builder), import them in training-frame-data.ts, drop the mirror and the literal pin.
Files: src/core/index.ts, src/game/app/training-frame-data.ts, its test. No sim behaviour change (re-export only).
