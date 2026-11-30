---
status: done
added: 2026-11-30
Sim: no
---

# WS session skew margin

A cached guest session token counts as expired `min(60 s, ttl/2)` early (clock skew, in-flight expiry), so a ticket request does not hit a 401 on a nearly dead session. Client only: `src/game/net/ws/online-client.ts`, test in `src/testing/net/online-client-connect.test.ts`. Ported from bbeb5e496; the no re-mint on resume part is already on main.
