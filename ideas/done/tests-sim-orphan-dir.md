---
status: done
added: 2026-12-01
size: S
sim: no
---

# tests/sim is included by no vitest project

`tests/sim/*.test.ts` (for example `tests/sim/idle-agent.test.ts`) is included by no vitest project, so those tests never run anywhere: a silent coverage gap.

Fix: add `tests/sim` to the `repo` project include in `vitest.config.ts` (the files import `tools/sim/*` and `src/core/data`, node environment only). Add a repo test that fails when any `*.test.ts` under `tests/` or `src/` is matched by no project include, so this cannot recur. If the newly included tests fail, report them; mark genuine legacy bugs `it.fails` per CLAUDE.md.
