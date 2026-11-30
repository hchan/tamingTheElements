---
status: done
added: 2026-11-30
---

# pc-gate log tail feed

Traced pc-gate.ts collect to analyzeFailure/failureLines. Found one lost branch: when `queue.fetch` threw after a partial extract, output.log was never read (the read sat inside the same try), so the tail was dropped. Fixed by reading the log in its own try; test in tests/repo/pc-gate.test.ts pins both the partial-extract and the no-log (empty log) fallbacks; fails without the fix.
