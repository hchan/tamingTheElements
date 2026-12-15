---
status: done
added: 2026-12-15
priority: medium
---

# Router-level heading focus test, drop redundant focusHeading calls

src/ui/router.ts calls focusHeading(container) after every mount, so the calls added to about.ts and race.ts are redundant. Remove them and test focus through the router (real about and race screens, unknown race slug too).
