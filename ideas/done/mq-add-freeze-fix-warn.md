---
status: done
added: 2026-12-13
priority: medium
---

# mq-add warns when the PC gate freeze is on and the row has no --fix

From ideas/brainstorm/builder-process-gaps-1212.md item 2. `tools/ci/mq-add.ts` now takes injectable `frozen` and `warn` deps; with the freeze on and no `--fix` it prints a stderr warning before `queued`. Exit code and queue line unchanged. Test: tests/repo/mq-add-freeze-warn.test.ts.
