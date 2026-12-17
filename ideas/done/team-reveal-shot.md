---
status: done
priority: medium
added: 2026-12-10
---

# Team select reveal

Part of S6 of [splash-and-montage-art](../in-progress/splash-and-montage-art.md): a team slot slides in and glows in the hero's element colour when a hero locks into it.

Built: `startReveal` in src/ui/screens/team-stack.ts sets `data-reveal` (the element id) on the newly locked slot only; the animation class `tsReveal` is added only when `prefers-reduced-motion: no-preference` (reduced motion keeps the still glow). Styles in src/ui/styles/team-reveal.css. DOM tests in src/ui/screens/team-stack.dom.test.ts; screenshot spec tests/e2e/team-reveal-shot.spec.ts (long gate, visual).

Still open in S6: hero, vs and intro splash wiring and the vs/end-of-match montage sequencing.
