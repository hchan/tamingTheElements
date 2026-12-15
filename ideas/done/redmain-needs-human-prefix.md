---
status: done
priority: medium
sim: no
added: 2026-12-15
---

# Red-main fixer nests the needs-human prefix every tick

`redmain-fix-logic.ts` nextStep built `needs-human: ${rm.reason}` while rm.reason already carried the prefix, so the log grew `needs-human: needs-human: ...` each pass. Fix: strip existing prefixes before prefixing; test in tests/repo/redmain-fix-logic.test.ts.
