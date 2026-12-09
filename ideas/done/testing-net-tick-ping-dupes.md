---
status: done
sim: no
size: S
added: 2026-12-08
---

# Testing net: drop duplicated TICK_MS / PING_MS / RTT window constants

src/testing/net/online-measure.ts, ws-transport.test.ts and online-scenarios.test.ts redefine TICK_MS (20) and PING_MS (2000) locally, and ws-transport.test.ts asserts `toBeLessThanOrEqual(5)` on the rtts length. Import TICK_MS from core, PING_MS from online-client-parts and RTT_WINDOW from link-quality so the harness cannot drift from the real values. Numbers produced must stay identical.
