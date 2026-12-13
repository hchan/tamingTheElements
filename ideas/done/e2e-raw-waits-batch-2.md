---
status: done
added: 2026-12-13
priority: medium
---

# Raw waits batch 2

action-bar-groups, arcade-stage-floors and danger-zone use `waitForArena`; arcade-tag uses `waitFor` for the `#main` hash wait.
Their `waitForFunction` counts in `tests/repo/fixtures/e2e-raw-waits.json` are 0.
