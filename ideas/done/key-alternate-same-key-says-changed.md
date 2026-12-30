---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# Pressing an action's only key for its alternate no longer says it was rebound
## Goal
On Key Bindings, choosing the alternate of a one-key action (Tag 1) and pressing its own key (9) said "Tag 1 is now 9."
while the alternate stayed "None".
## Outcome
It now says the key is already in use by that action and the alternate is unchanged; nothing is saved. Test:
`src/ui/screens/key-bindings-same-key-alternate.dom.test.ts` (failed before the fix). No browser run.
