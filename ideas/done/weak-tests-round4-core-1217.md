---
status: done
added: 2026-12-17
priority: low
---

# Weak tests round 4 (src/core)

Replaced weak assertions (toBeInstanceOf, toBeDefined, not.toThrow only) with exact-value assertions in four src/core tests:
rng `saveState` words, migrate legacy `params` passthrough, `decodeHello` junk rejection, `decodePacket` byte soup (length gate plus re-encode
round trip). Each was checked to fail under one mutation of the code under test (reverted). Remaining weak spots: relay `codec.test.ts` fuzz loops
(not.toThrow only), `checkOptions` accepts-valid case.
