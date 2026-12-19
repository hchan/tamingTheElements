---
status: done
added: 2026-12-17
priority: medium
---
# merge queue rc=21 summary names the new red test and file

Goal: the rc=21 line in mq-runner.log (new tests/repo reds after merge, main reset) prints the failing test file and title, not only the code. Why: 2026-12-17 rc=21 rows (a69a3, ae5f6, ae088) needed a log dig to see the cause. Test: tests/repo case feeding a stub vitest result. Files: tools/ci/merge-queue*.ts, tools/ci/mq-runner.ts.

Closed 2026-12-19: shipped in f4c3caaa6
