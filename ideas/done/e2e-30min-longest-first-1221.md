---
status: done
priority: high
added: 2026-12-21
---

# Full e2e lane runs spec files longest first

## Problem

PC full run raw-20261221-140400-full-6e4f73 took 38.3 min; fewer than 4 of 4 slots were busy for 9.2 min because the costliest specs (ability-fx 729 s, online-result 547 s, arcade 440 s ...) started late. Playwright ignores CLI file order (files come from a name-sorted directory walk, spec args only filter), so a sorted spec list would not help.

## Proposed fix

Playwright dispatches projects in config order. `playwright.ordered.config.ts` gives each of the 12 costliest specs (by `tools/ci/e2e-durations.json`) its own project, costliest first, and keeps every other spec in the base `chromium` project. The pure sorter is `tools/ci/e2e-order.ts` (specs missing from the durations go last, so they stay in the base project). `buildSpec` in `tools/ci/e2e-route-remote.ts` adds `--config playwright.ordered.config.ts` for the full lane (`run` kind, no own `--config`).

## Test

`tests/repo/e2e-order.test.ts`.

## Outcome

Wired into the full lane. Verified with `playwright test --config playwright.ordered.config.ts --list`: same 759 tests in 220 files as the base config; head projects list first. Proof is the next nightly full run (check its wall time and slot idle time). The durations file is stale (ability-fx 106 s), so the head is only as good as the last `e2e:durations` restamp.
