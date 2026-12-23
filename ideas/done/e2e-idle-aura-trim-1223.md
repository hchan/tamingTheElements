---
status: done
added: 2026-12-23
size: S
priority: high
sim: no
class: e2e-trim
---

# Trim tests/e2e/idle-aura.spec.ts (e2e-idle-aura-trim-1223)

Goal: at least 40% faster idle-aura.spec.ts, every assertion kept. Edit only that spec. Test: the spec before and after through
the router. Acceptance: green and faster, else say plainly that no real cut exists.

## Outcome (2026-12-23)

Before 279 s (PC e2e 20261223-092226-short-7ae0b8, 4 passed, 4m39s). After 239 s (PC e2e 20261223-092954-short-62481e, 4 passed,
3m59s): 14% faster, short of the 40% goal. The spec has 4 tests (not 10), one per race, each needing its own boot; the remaining
~60 s per test is the 151-tick step() under SwiftShader (intro 91 + 40 + 20, each tick drawn) plus screenshots, which no assertion
can drop. The banner-settle loop (64 rAF round trips) became one 28-frame round trip (the ease needs 15), settle() one 6-frame
round trip. No assertion changed. A shared page would save only context creation, so it was not forced.
