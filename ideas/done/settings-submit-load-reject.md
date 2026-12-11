---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Settings Save and Mount handle a rejecting store

`settings.ts` Save and Mount `store.load().then(...)` had no rejection handling: a rejecting store left the status empty or "Loading..." forever. Add `.catch` to both (as objectives.ts does).
