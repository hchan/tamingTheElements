---
status: done
priority: low
added: 2026-12-08
---

# e2e-route env numbers parse strictly

`num` in tools/ci/e2e-route.ts accepts `0x10`, `1e2` and negatives. Accept only `/^\d+(\.\d+)?$/` (decimals stay: macLoadMax is a load average), else the default.
