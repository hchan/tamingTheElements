---
status: idea
added: 2026-11-29
sim: no
size: S
blocked-by: none
Files: tests/repo/gate-steps.test.ts
---

# Test gate runStep and runStepAsync

Assert exit-code and output-tail pass-through with the command swapped so pnpm is not started. Check overlap with the existing test first. Pure test addition: no behaviour change, no src/core edit. Acceptance: the new test passes and fails when the covered behaviour is mutated; `gate:commit` passes.
