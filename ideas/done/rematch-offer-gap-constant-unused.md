---
status: done
added: 2026-12-08
sim: no
size: S
---

# rematch-offer-gap-constant-unused

`REMATCH_OFFER_MIN_GAP_MS = 1000` (src/game/net/ws/rematch-protocol.ts:12) was unused. Add a unit test pinning that across any sequence of again/leave/tick inputs `stepRematch` emits at most 1 offer and 1 withdraw (relay limit 1 per second, docs/ONLINE-PROTOCOL.md ~176), and use the constant in the test. No runtime behaviour change.

Done note: a `leave` within 1 s of `again` sends a withdraw the relay may refuse (rate error 0x0009); not fixed on purpose. The test pins this as a known gap.
