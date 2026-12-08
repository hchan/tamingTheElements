---
status: done
added: 2026-11-30
---

# Unit test for the online quick-rematch module

`src/game/app/online-quick-rematch.ts` was only covered through the happy-dom screen test. Add `online-quick-rematch.test.ts` with a fake OnlineClient and manual `after`/`now`: again() true with caps bit 2, false when unarmed or no cap; requeue phase calls requeue and disarms; the no-rematch error frame requeues; disarm stops the tick. Test-only.
