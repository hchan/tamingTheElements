---
status: idea
added: 2026-12-24
priority: low
---

# Accessibility options: smaller gaps left after the in-fight check

Found by [access-options-in-fight-truth-check-1224](../done/access-options-in-fight-truth-check-1224.md), read from code only
(no test yet). None hides information.

1. High contrast does not change the Board (sides differ by shape, squares carry element marks, so nothing is colour-only), the
   action bar slots, or the results page panels (only buttons and menu links get outlines).
2. Under Reduce motion the Sting cast still throws 3 moving particles (`src/game/fx/sting-fx.ts`, on purpose), although the setting
   says it turns off particles.
3. Style files that animate only under the system's "no preference" rule ignore a saved "Reduce motion: off" when the system asks
   for reduced motion.
