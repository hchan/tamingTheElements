---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
Files: tests/repo/gate-steps.test.ts
---

# Test gate runStep and runStepAsync

Assert exit-code and output-tail pass-through with the command swapped so pnpm is not started. Check overlap with the existing test first. Pure test addition: no behaviour change, no src/core edit. Acceptance: the new test passes and fails when the covered behaviour is mutated; `gate:commit` passes.

Progress (2026-11-29): tests/repo/gate-steps.test.ts added (9 tests: runStep via a fake corepack on PATH, runStepAsync via argv override). Overlap: gate.test.ts covers runConcurrent only. Mutation-checked: tail slice, killed 143, status fallback, cmd build all fail the tests; `code ?? 1` to `?? 0` on close survives (equivalent: error path uses its own fin(1)).
