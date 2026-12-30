---
status: done
priority: medium
added: 2026-12-30
sim: no
size: S
class: bug
---

# A Super, Weather or Run press with Guard held does nothing and says nothing

With the meter or charge full, the sim refuses Super, Weather and Run while Guard is held. No line was shown, though
a Charge press in the same spot says "Can't charge: guarding".

## Outcome

Fixed: the press now says "Can't use Super while guarding", "Can't use Weather while guarding" or "Can't run while
guarding" above the action bar. Test: `src/game/scenes/swap-guard-refusal.dom.test.ts`. Not checked in a browser.
