---
status: done
added: 2026-12-13
priority: medium
---

# e2e swallowed catch: loading splash and parity helpers

Removed the swallowed catches in loading-splash-shot.spec.ts (await the route, unrouteAll wait) and parity/helpers.ts (tap only while #tourSplash is visible); both fixture entries dropped.
