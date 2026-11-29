---
status: idea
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
