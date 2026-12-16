---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Capture console in two-context online specs

online-quick and online-p2-action-bar import `test`/`expect` from `./support/test` and call `captureConsole` for each second-context page, so a failure attaches `console-<name>.txt`. Guarded by tests/repo/e2e-capture-fixture-adopted.test.ts.
