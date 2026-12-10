---
status: done
priority: low
added: 2026-12-08
---
# Verify dark-flag sim slices on main moved nothing

Measured on main (incl. 9dbf59a24 static kind) merged tree, 2026-12-10. No code, golden or baseline changes.

- Slices: mvc-super-jump-slice (SUPER_JUMP_ENABLED), hot-dot-bleed-kind-slice (BLEED_ENABLED), weather-sim-schedule-slice (withWeather), hot-dot-static-kind-slice (STATIC_ENABLED).
- `vitest run --project core`: pass, 7821 passed, 5 expected fail, 2 skipped.
- `balance:compare --ruleset arcade --roster full`: every hero +0.0pp, stalemates 2 -> 2, timeouts 0 -> 0, style means unchanged.
- `balance:compare --ruleset arcade --team-size 2`: every hero +0.0pp, stalemates 0 -> 0, timeouts 0 -> 0. (`--roster full` is rejected with team size 2; the default roster was used.)
- Verdict: clean, no bisect needed.
