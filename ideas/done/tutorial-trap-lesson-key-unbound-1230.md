---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Practice lesson 2 says "on unbound" with no Trap key

Problem: with both Trap keys taken by other actions, the lesson read "Ember Flutter on unbound", with no way shown to cast it.

## Outcome

The card now says no key is set, and to click the slot or set a key in Settings. Test: `src/game/app/tutorial-steps.test.ts`.
