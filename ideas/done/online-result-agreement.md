---
status: done
added: 2026-11-18
---

# Online result agreement

The quick match screen shows the local result of the match. Both clients should report it to the service (RESULT frame, answered by RESULT_ACK) and compare: a disagreement would show a plain "results differ" note and offer the desync report. Also decide what the service does with two different results (no ranking yet, so only logging at first).

Shipped: src/game/net/ws/match-report.ts, RESULT_ACK disagreed in src/core/relay/conformance-cases.ts, RESULT_DISAGREE_TEXT in src/game/app/online-quick-model.ts, tests/e2e/online-result.spec.ts (triaged 2026-11-27)
