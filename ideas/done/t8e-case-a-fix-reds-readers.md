---
status: done
added: 2026-12-01
Sim: no
---

# T8 E: case-A and fix-gate-reds read the run ledger

`caseAUsedTonight` is true on a marker or a ledger case-A row within 20 h; `takeGateReds` takes the union by runId of legacy and ledger PC reds (ledger-only: suspect from null, count 0; Mac reds never). TTE_PUSH_READ_LEGACY=1 restores the old behaviour; an unavailable ledger falls back to legacy. Tests: tests/repo/nightly-case-a-source.test.ts, nightly-fix-gate-reds-source.test.ts.
