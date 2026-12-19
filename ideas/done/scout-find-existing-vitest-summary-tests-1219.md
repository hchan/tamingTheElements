---
status: done
added: 2026-12-19
sim: no
size: S
priority: low
---

# Tests naming findExisting and vitestSummary

`findExisting` (tools/ci/scout-to-ideas.ts) and `vitestSummary` (tools/ci/vitest-teardown-hang.ts) were named by no test. Add direct tests: findExisting over a tmp ideas dir (brainstorm, in-progress, done hits and a miss); vitestSummary for no summary, passed, failed and ANSI-coloured output.

## Files

- `tests/repo/scout-find-existing-vitest-summary.test.ts`
