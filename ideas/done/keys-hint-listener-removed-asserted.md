---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# keys-hint listener removal is asserted

The test "the key hint is revealed by FIGHT_OVER_EVENT and the listener is then removed" in src/game/app/arcade-versus.dom.test.ts only checked visibility and opacity. It now also checks the window listener is removed and the 7 s fallback timer is cleared.
