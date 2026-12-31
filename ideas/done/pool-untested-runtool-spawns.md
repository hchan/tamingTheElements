---
added: 2026-12-30
title: pool:check --next lists CLI tools as untested although tests spawn them via runTool
status: done
priority: low
---

`tools/sim/level-order-cli.ts`, `tour-modes-cli.ts` and `tour-real-fights-compare.ts` are covered by tests in `tests/sim/`
that call `runTool('<name>.ts', ..)` (tests/sim/tool-cli-run.ts). The scan in `tools/ci/pool-untested.ts` only sees imports
and full `tools/<dir>/<name>.ts` paths, so it keeps suggesting them.

## Outcome

`untestedToolFiles` now counts `runTool` calls in tests that import tool-cli-run. Test: tests/repo/pool-untested.test.ts.
