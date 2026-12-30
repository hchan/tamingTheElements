---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Back on Key Bindings and About still returns where it did after a reload

## Goal

Reloading a page opened from Help or Settings keeps its Back link pointing there.

## Files

- src/ui/router.ts
- src/ui/return-after-reload.dom.test.ts

## Outcome

Where a page was opened from lived only in memory. The router now also keeps it on the history entry. Test: `src/ui/return-after-reload.dom.test.ts` (its three reload cases failed on the old code).
