---
status: done
added: 2026-12-02
---

# redmain:fix is never scheduled, so a red main waits for a human

## Problem

`tte-gate/redmain-status.json` does not exist: `redmain:fix` never ran because nothing schedules it. OPTIMISTIC-CI.md also wrongly said the pc-gate tick job is not installed.

## Proposed fix

Launchd job `dev.tte.redmain-fix-tick` (600 s) in `tools/ci/nightly-install.ts`; docs and coordinator rule 6 updated. The coordinator runs the installer.

## Test

`tests/repo/nightly-install.test.ts` expects the label and interval 600.
