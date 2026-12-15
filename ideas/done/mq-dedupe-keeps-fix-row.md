---
status: done
added: 2026-12-15
sim: no
size: S
priority: high
---

# mq dedupeQueue keeps the --fix row

`dedupeQueue` (tools/ci/mq-runner-pure.ts) kept the first row per branch, so a branch queued plain and re-queued with `--fix` stayed plain and waited behind a PC-gate freeze (ideas-close-shipped-repo-guards, about 1 h). Now the first position is kept and upgraded to `--fix` if any duplicate has it. `dedupeRaw` uses the same function. Test in tests/repo/mq-runner.test.ts.
