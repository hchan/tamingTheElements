---
status: done
sim: no
size: XS
added: 2026-12-08
---

# Export TIMER_LOW_TICKS and MMR_PROVISIONAL_GAMES; tests import them

round-announcer.test.ts used literals for the low-timer boundary and colours; hidden-mmr.test.ts used 9/10 for the provisional boundary. Export the constants and import them (behaviour unchanged).

Shipped: both constants exported; tests import them (plus a TIMER_LOW_TICKS+1 boundary assert). Behaviour unchanged.
