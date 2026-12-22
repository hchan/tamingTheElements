---
status: done
added: 2026-12-21
sim: no
size: S
priority: low
---


## Outcome

`nextRow` in tools/ci/mq-runner-pure.ts now picks `--fix` rows first, then rows whose branch diff against main touches only `*.md` under docs/ or ideas/, then queue order; test: tests/repo/mq-runner-docs-lane.test.ts.
