---
status: done
added: 2026-12-01
---

# depcruise: help-guide imported src/game/hud

`src/ui/screens/help-guide.ts` and its test imported `CC_DR_RESET_TICKS` from `src/game/hud/cc-dr-tracker.ts`, which the `ui-layering`
rule forbids. The constant now lives in `src/game/platform/cc-dr-window.ts` (allowed for src/ui); the tracker imports and re-exports it,
so `tests/repo/cc-dr-tracker-drift.test.ts` still pins it to the sim. The rule is unchanged.
