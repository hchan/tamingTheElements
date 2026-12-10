---
status: done
added: 2026-12-10
sim: no
size: S
priority: medium
---

# Split collect and submit out of pc-gate.ts (pc-gate-collect-split)

Parent: split-pc-gate-ts. `collect`, `submitJob`, `recordRun`, `recordNotRunEvidence`, `resolveReds`, `noJobId`, `codeOf`, `logFb` and `failedFromSummary` moved to `tools/ci/pc-gate-collect.ts` (176 lines); `pc-gate.ts` 566 -> 406 lines. `failedFromSummary` is still re-exported from pc-gate.ts. Behaviour unchanged; pc-gate tests untouched.
