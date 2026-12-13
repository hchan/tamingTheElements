---
status: idea
added: 2026-12-12
priority: low
---

# round-pacing and super-timing: unknown flag exits 2

Same gap as fun-noise, hard-spread, stun-lock and hazard-dodge-probe: `--bogus` crashes with ERR_PARSE_ARGS_UNKNOWN_OPTION and exit 1 (verified by running both today) because `parseArgs` is outside the try.

- **Files:** tools/sim/round-pacing.ts, tools/sim/super-timing.ts, new tests/repo/sim-tools-unknown-flag.test.ts
- **Goal:** put `parseArgs` inside the existing error path of each so an unknown flag prints a one-line message and exits 2.
- **Test:** spawnSync of each tool with `--bogus`: status 2, stderr names `--bogus`, no ERR_PARSE_ARGS. Fails before the change.
- **Acceptance:** existing round-pacing and super-timing tests unchanged and green; no src/core edits. Remaining tools with the same gap (range-probe, hard-target-avoidance, ability-usage, tools/assets/hero-floor-contrast) are a follow-up.
