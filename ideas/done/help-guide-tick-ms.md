---
status: done
sim: no
size: S
added: 2026-12-08
---

# help-guide derives tick rate from TICK_MS

`src/ui/screens/help-guide.ts` has a private `TICKS_PER_SECOND = 50` and `help-guide.test.ts` repeats a bare `/ 50`.
Derive both from `TICK_MS` (`@core/index`) as `1000 / TICK_MS`.
Acceptance: no bare 50 tick rate in either file; the test passes.
