---
status: done
added: 2026-12-01
---

# Direct tests for tools/ci/nightly-e2e-ledger.ts

## Problem
`pool:check --next` flagged tools/ci/nightly-e2e-ledger.ts as untested: no test imported it directly. It was only exercised through nightly-e2e.ts by tests/repo/nightly-e2e-run-ledger.test.ts, so a shape change in one of its row writers would show up only as an indirect failure, or not at all.

## Proposed fix
Add tests/repo/nightly-e2e-ledger.test.ts, which imports the module directly and covers every export: e2eRunId, precheckRunId, e2eStart, e2eEnd, e2eNotRun and precheckRow. It writes to a temp ledger dir under the worktree .scratch/ (never the system temp dir). Tests only, no source edit.

## Test
tests/repo/nightly-e2e-ledger.test.ts, run with `corepack pnpm exec vitest run tests/repo/nightly-e2e-ledger.test.ts`. It checks:
- run ids: the raw id, else the synthetic `e2e-<startedAt>`, and `precheck-<startedAt>`;
- field shapes: lane, machine, event start/end, counts with unrecorded, failing as file:line capped at 10, redClass known-red vs unrecorded, verdict ok/red/not-run, and omitted code/rawId/ranOn when empty;
- a pending status writes nothing;
- start plus end rows fold into one run;
- a write failure (ledger dir under a plain file) never throws and logs one `run-ledger: append failed` stderr line per append, via appendRunSafe.
