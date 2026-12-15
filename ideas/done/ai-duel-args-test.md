---
status: done
added: 2026-12-15
priority: low
---

# ai-duel args test

parseDuelArgs defaults, bounds and rejection ("-1", "1.5", bad values) are already covered by tests/repo/ai-duel-args.test.ts. Only an unknown option and the DuelArgsError class are not asserted; no change made.
