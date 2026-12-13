---
status: done
added: 2026-12-12
priority: medium
---

# Hero panel: icon-only style badge has no screen-reader word

Closed as not needed (2026-12-12): the only icon-only call (hero-panel.ts line 230) already appends an `srOnly` span with the style word (`(element, Melee|Ranged)`) right after the aria-hidden badge, so screen readers get the word.

In `src/ui/screens/hero-panel.ts` `styleBadge(style, false)` renders an aria-hidden SVG and a `title` only, so screen readers can lose the Melee/Ranged word (icon-only call near line 228). Add a `.srOnly` span with `STYLE_WORDS[style]` in the icon-only form, keep the title; first check whether the word already appears next to the badge and close as not needed if so. Test in `hero-panel.dom.test.ts`: icon-only textContent is the word via `.srOnly`, title unchanged, with-word form still has the word once. No visual change.
