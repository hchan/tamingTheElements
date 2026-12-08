---
status: done
added: 2026-11-29
size: S
sim: no
---
# Nightly push blocked: 15 unrecorded reds and the fix job's claude exit 1

Diagnosis (2026-11-29): the 2026-11-28 full e2e was RED at 3131139 (15 failed, 0 known-red). The push job pushes only after a green or known-red-only run, and nightly:fix ended `blocked: claude failed (exit 1); stopping, nothing is recorded`, so nothing was pushed (last origin move 2026-11-26).

Reds: online-result.spec.ts x8 (all fail in pickAndReady, P0), help-controls, hero-unselect, keyboard (waitForRoute), picker-bar, responsive, tour-tile-name-size (layout at 1280x720), roster24-shot (flaky timeout).

Fix steps:
- Fix the claude exit 1 in nightly:fix (see nightly-claude-auth-followups.md; run `pnpm nightly:fix --dry-run` by day).
- Coordinator: one S brief for online-result pickAndReady (likely one shared cause), one for the 1280x720 layout specs; record the P2s in tools/ci/known-red.json in one brief (shared file).
- Consider letting the push job push the last tested-green commit when the newest run is red only in specs unrelated to the diff since the previous push.

## Progress

- 2026-11-29 (nightly-fix claude exit 1): not reproducible by day. The exact `claudeArgs` + `claudeEnv` call under the real env exits 0 and prints `ok` (claude 2.1.296); the plist PATH includes `~/.local/bin`. The 2026-11-28 collect log tail has no reason text, so that run predates 6e7e6e911 (failure reason + `nightly-fix-claude-fail-N.txt` dump) and the one-retry; the cause of that exit 1 is unknown (transient or auth at night) and the next failed night will carry its reason. Found and fixed a real defect on the way: `nightly:claude-check` used a PATH without `~/.local/bin` and always said `spawnSync claude ENOENT`, so the by-day auth check could not run. Fixed with a test. Stderr also shows harmless `Write(...)` deny-rule warnings (Edit rules already cover them).
- Still open: online-result pickAndReady briefs, 1280x720 layout briefs, known-red.json records (shared file), push-last-green-commit idea.
- 2026-11-29 (reds rechecked, closes this idea): reran all 8 spec files (online-result, help-controls, hero-unselect, keyboard, picker-bar, responsive, tour-tile-name-size, roster24-shot) once via `pnpm e2e`: 97 passed, 0 failed, 0 flaky. `e2e ran on: PC (job 20261129-154627-short-cd48d3, short lane) -> exit 0`. All 15 reds of the 2026-11-28 run are green on main (151665cda), so no known-red.json records and no per-cause ideas are needed. The claude exit 1 is covered by the earlier entry; the push-last-green idea is split to `nightly-push-last-green-commit.md`.
