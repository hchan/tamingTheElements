---
status: done
added: 2026-12-13
priority: high
---

# Guide Trap card test red after the Brine Leech go-live

The Brine Leech go-live (SIM_VERSION 165) added a live signature trap, so the Guide's Trap card now lists 10 rows, not 9.
The guide row is correct (derived from the live signature flags). `src/ui/screens/guide.dom.test.ts` now expects Brine Leech
(hero `curomo`) after Grave Tusks, in signature-flag order. No src/core or data change.
