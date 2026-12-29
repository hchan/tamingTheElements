---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Tentacle Lash is not a wide strike

## Problem

Abyssor's lesson calls Tentacle Lash "long, wide". Its box is 160 by 30 px: long, but as thin as Kelp Lash and well under
the 80 px height of a fighter.

## Outcome

The lesson says "A long lash". Words only. Test: `src/ui/screens/ability-lessons-truth.test.ts` (seen failing on the old words).
