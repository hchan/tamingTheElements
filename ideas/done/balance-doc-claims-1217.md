---
status: done
added: 2026-12-17
priority: low
---

# Pin the process claims in docs/BALANCE.md

Checked the commands, flags and baseline paths named in docs/BALANCE.md against package.json and tools/sim. No drift found; `tests/repo/balance-doc-claims.test.ts` pins them (commands, flags, baseline files, default tolerance, tournament size).
