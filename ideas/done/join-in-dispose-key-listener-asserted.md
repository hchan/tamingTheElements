---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# Join-in dispose: assert the keydown listener is removed

The dom test "key, pick button, then onJoin once; dispose removes the overlay" only checks the overlay is gone after off(). After off(), dispatch keydown with JOIN_KEY on document: no #joinIn returns, onJoin stays at one call, event.defaultPrevented is false.
