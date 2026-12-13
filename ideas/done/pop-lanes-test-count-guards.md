---
status: done
added: 2026-12-13
priority: low
---

# pop-lanes fuzz rounds: count guards

The seeded sweeps in `src/game/fx/pop-lanes.test.ts` had conditional checks (`if (near)`, `if (overlaps)`, `l ?? []`) that would pass
silently if the fixed seeds never reached them. Each branch now has a counter asserted greater than 0.
