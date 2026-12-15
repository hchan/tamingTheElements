---
status: done
added: 2026-12-15
priority: medium
---

# hud-labels-sf-assert

tests/e2e/hud-labels-sf.spec.ts claimed Charge reads H and Cleanse reads ';' but only asserted no page errors. Assert the action-slot labels via `arena.actionSlots()` with messages; raise the expects floor in e2e-raw-waits.json from 1 to 3.
