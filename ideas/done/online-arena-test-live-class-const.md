---
status: done
sim: no
size: S
added: 2026-12-08
---

# online-arena dom test: use ONLINE_LIVE_CLASS

src/game/app/online-arena.dom.test.ts hard-codes the live CSS class literal in its classList check. Import `ONLINE_LIVE_CLASS` from './online-arena' and use it, so the test follows the constant. Test-only change.
