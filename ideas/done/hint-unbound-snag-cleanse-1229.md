---
status: done
added: 2026-12-29
priority: low
class: bug
---

# First-fight and stage cards say "unbound" beside a key that works

Problem: with Snag's own key taken by another action the cards read "Snag with unbound or 1"; with Cleanse's keys taken they read "press unbound to Cleanse" though the extra Cleanse key still works.

## Outcome

The cards name only the keys that work. Test: `src/game/app/hint-unbound-keys.test.ts`.
