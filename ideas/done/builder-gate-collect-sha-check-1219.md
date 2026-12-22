---
status: done
added: 2026-12-19
sim: no
size: S
priority: high
---

# builder-gate-collect sha check

The collector now compares `git rev-parse` of the branch (injectable `head` dep, `realHead`) with the ledger row's sha before mq-add. A moved head prints `MOVED <branch> gated <sha7> head <sha7>: rerun check:builder`, a missing branch prints `GONE <branch>`; both mark the row collected so they print once. The `it.fails` gap test in tests/repo/builder-gate-collect.test.ts is now a passing test, plus one for GONE.
