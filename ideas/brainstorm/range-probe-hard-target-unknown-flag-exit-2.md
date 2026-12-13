---
status: idea
added: 2026-12-12
priority: low
---

# range-probe-hard-target-unknown-flag-exit-2

Same gap as fun-noise, hard-spread, stun-lock, hazard-dodge-probe, round-pacing and super-timing: `--bogus` crashes with ERR_PARSE_ARGS_UNKNOWN_OPTION and exit 1 (verified by running each today) because `parseArgs` is outside the error path.

- **Files:** tools/sim/range-probe.ts, tools/sim/hard-target-avoidance.ts, new tests/repo/sim-tools-unknown-flag-b.test.ts
- **Goal:** put `parseArgs` inside the existing error path of each tool so an unknown flag prints a one-line message and exits 2.
- **Test:** spawnSync of each tool with `--bogus` (pattern: tests/repo/stun-lock-cli.test.ts): status 2, stderr names `--bogus`, no ERR_PARSE_ARGS. Fails before the change.
- **Acceptance:** existing tests for these tools unchanged and green; no src/core edits.
