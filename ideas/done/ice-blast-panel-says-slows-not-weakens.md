---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The Ice Blast panel line says it weakens the foe

## Goal

The hero panel said Morblass's Ice Blast "weakens the foe". A chilled foe deals and takes the same damage as before: it is only stunned and slowed.

## Acceptance

- The panel line names damage, slow and stun, and no weakening.

## Outcome

Fixed in `src/ui/screens/hero-info.ts`. Test: `src/ui/screens/ice-blast-words.dom.test.ts` (failed first). Not checked with a screenshot.
