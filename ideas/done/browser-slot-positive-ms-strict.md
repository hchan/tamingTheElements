---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# positiveMs digits-only and setTimeout-bounded

positiveMs accepted `1e3`, `0x10` and values above 2147483647. Accept only digits, safe integer, 1..2147483647, else the fallback.
