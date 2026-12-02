---
status: done
added: 2026-12-01
source: nightly-four-nights-no-pass
---

# Rerun help-controls, hero-unselect and keyboard specs (red on the 11-28 night)

Goal: rerun the specs that were red on the 11-28 night through the e2e router (PC):
`pnpm e2e -- tests/e2e/help-controls.spec.ts tests/e2e/hero-unselect.spec.ts tests/e2e/keyboard.spec.ts`.

They cover the help chips row, World Tour tile names unclipped, and no keyboard trap on #help.
If green, move this idea to done with the evidence. If red, fix (max 3 rounds). help-controls.spec.ts
is being trimmed on branch test-pyramid-help-firstrun-dom: report a red there, do not edit it.

## Result (2026-12-01)

All green: 26 passed, 0 failed (help-controls 6, hero-unselect 4, keyboard 16).
e2e ran on: PC (queue job raw-20261202-050419-short-0ca0fe, short lane, sha 66ac048, 2026-12-01T21:18-08:00) -> exit 0
