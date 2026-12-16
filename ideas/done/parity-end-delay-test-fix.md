---
status: done
added: 2026-12-16
priority: medium
sim: no
---
# Repair PARITY end-delay test after extract

tests/repo/parity.test.ts matched `setTimeout(...END_DELAY_MS)`; after 779338c37 the call is `set(o.onEnd, END_DELAY_MS)` in src/game/scenes/arena-match-end.ts. Pattern updated; constant 1200 still asserted. Mutation (3000) turns it red.
