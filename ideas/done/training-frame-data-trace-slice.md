---
status: done
priority: low
added: 2026-12-08
---

# Training frame data: measured trace table (read-only slice)

Goal: a generated table of per-hero basic-attack timing (command, first spawn/hit, ready) measured by a headless seeded duel, read by training-frame-data.ts. No src/core change.

Twin of [training-frame-data-accuracy](../in-progress/training-frame-data-accuracy.md). sim: no (read-only; no src/core change, no golden or SIM_VERSION movement).

Done: `tools/gen/gen-frame-trace.ts` runs a seeded headless Arcade duel per hero (foe at 90/260/420 px, nearest where the basic lands) and writes `src/game/app/training-frame-trace.generated.ts` (command to first spawn, first hit, slot ready). `frameDataFor` uses the measured startup and ready tick when a row has them. `tests/repo/frame-trace-table.test.ts` fails when the table is stale (mutation proven).

## Remaining

- The table is keyed by basic-attack sprite only; secondary abilities, Dash and Guard still use estimates.
- Spawn is always tick 0 (the sim casts on the command tick), so a true wind-up stays unmeasurable without a sim-side cast phase; startup here is command to first hit.
- Rows with ready -1 (cooldown longer than the 400 tick window, or never hit) fall back to the old estimate.
- docs/REPO-MAP.md may want lines for tools/gen/gen-frame-trace.ts and the generated table (not added: shared file).
