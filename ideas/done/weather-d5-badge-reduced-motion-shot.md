---
status: done
added: 2026-11-28
---

# Sky badge: reduced-motion and crossfade-fade checks

The SKY badge (weather-d5-badge-wiring) has an e2e only for the settled state and the cast handover. Still unchecked in a real game: the fade-in alpha (0.5..1) while a state crossfades in, and the reduced-motion case (alpha 1, no fade), plus a screenshot with a status chip row forcing the badge to slide down.

Sim-blocked: no

Size: S.

Shipped: 2026-11-28. tests/e2e/weather-d5-badge.spec.ts gained a crossfade fade-in check (alpha 0.5..1, then 1), a reduced-motion check (alpha 1 mid-crossfade) and a chip-row case; the shot is attached to the test report. No badge bug found.
