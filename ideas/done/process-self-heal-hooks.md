---
status: done
added: 2026-11-28
---

# Process self-heal hooks

Shipped: coordinator-loop rule 8 (empty pool or failed night is work), `.claude/hooks/push-alarm.mjs` (NOT PUSHED line), `prompt-push-alarm.sh`
(UserPromptSubmit), and the Stop hook's rule-8 text plus ESCALATE after 3 idle turns, with tests in `tests/repo/push-alarm-hook.test.ts` and `stop-agent-pool-hook.test.ts`.
