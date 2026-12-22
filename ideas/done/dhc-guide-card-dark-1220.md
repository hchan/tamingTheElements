---
status: done
class: feature
added: 2026-12-20
priority: medium
sim: no
size: small
---

# Delayed hyper Guide card (dark)

Goal: a Guide card explaining the delayed hyper (call the next hero's Super within about a second of the first link; one bar per
link). It is shown only when `DELAYED_HYPER_ENABLED` is on, so players see no change while the flag is off.

Files: src/ui/screens/guide-data.ts, src/ui/screens/guide-data.test.ts.

Test: flag on shows the card, flag off hides it (fails without the change).

Acceptance: vitest, eslint, check:pc.
