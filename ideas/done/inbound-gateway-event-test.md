---
status: done
added: 2026-11-30
---

# inbound-gateway-event-test

`gatewayEvent` in `src/game/net/ws/inbound.ts` has no test (`gatewayNotice` does). Add one in `inbound.test.ts`: a notice payload gives `{ t: 'gateway-notice', text }`; a frame, malformed or non-notice input gives `undefined`.
