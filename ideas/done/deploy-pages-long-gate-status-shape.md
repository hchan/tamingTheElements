---
status: done
priority: low
added: 2026-12-08
---

# deploy-pages: long-gate-status.json holding null or [] throws a TypeError

checkLongGate reads status.enforce after parsing; `null` throws. Use the parsed value only if it is a plain object, else `{}`.
