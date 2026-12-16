---
status: done
added: 2026-12-15
sim: no
priority: high
---

# red-orphan-stick-flick

stick-flick.ts (merged dark in 7e0c65be1) is imported only by tests; no-orphan-game-modules failed on main. Added it to ALLOWED as a deliberate dark helper (same as assist-slot.ts). Cause: gate:fast runs affected tests only, so the full repo run caught it.
