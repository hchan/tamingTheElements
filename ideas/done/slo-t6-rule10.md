---
status: done
added: 2026-12-01
---

# SLO rule 10 in the coordinator loop (T6 of the gate-miss process fix)

Added rule 10 (an SLO breach is work, plus the evidence rule) to `.claude/rules/coordinator-loop.md`, the `MISSED` and `SLO BREACH` Monitor match to rule 6, the pool hard max 20 to rule 2, and `slo:check` to `.claude/tick-prompt.md`. Pinned by `tests/repo/coordinator-loop-cadence.test.ts`.
