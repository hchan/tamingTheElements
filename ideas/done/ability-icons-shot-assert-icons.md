---
status: done
added: 2026-12-15
priority: low
---

# Ability icons shot spec asserts the named ability slots

tests/e2e/ability-icons-shot.spec.ts promised approved AI icons per hero but only checked slots.length > 0. It now asserts the bar holds an
ability slot with the sprite key that maps to the icon (emberBite, hurlRock, lureOrb, talonRake). Passed on the PC (4 passed).
