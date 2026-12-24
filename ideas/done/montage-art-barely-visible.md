---
status: done
added: 2026-12-24
priority: low
class: visual
---

# The versus montage and hero-select art are hard to see

Seen in the real-game shots taken for versus-montage-go-live-1224 (`tests/e2e/vs-montage-steps.spec.ts`). All text is readable, but:

- Versus loading: the stage intro art shows only as a tint inside the thin heading strip, and the montage adds only centring, letter spacing and a glow. No hero names or portraits are revealed. `screen-backdrop.css` overrides most of `vs-montage.css` there.
- Hero select: the lead hero's splash art is mostly covered by the picker panels.

Also tidy: stale `?ff=vsMontage` comments in `src/ui/screens/arcade-versus.ts` and `src/ui/styles/vs-montage.css`, and `leadBackdrop` on the Versus picker is now painted over by the hero backdrop.

## Outcome

Fixed on both screens, checked in real-game shots from the PC (no new art).

- Cause on the loading screen: `screen-backdrop.css` styles `#battle > .heading[data-splash=...]` (1,2,0), which beats every montage rule whatever the load order; the default gold inset glow also washed out the small heading strip, and no names or art were in the DOM.
- Loading screen: `mountVsCard` adds both lead heroes (shipped full-body painting, name, element) over a full-screen stage painting. Styles in `vs-montage.css` use `#battle` and `:has(> .montageVs)` to outrank the backdrop rules.
- Hero select: lighter scrim and lifted shadows on the hero painting, see-through fieldset, text on its own plates, dark band behind the heading. High-contrast mode keeps the old look.
- Stale `?ff=vsMontage` comments removed.

Tests: `tests/e2e/vs-montage-steps.spec.ts` and `src/game/app/vs-montage-wire.dom.test.ts` fail on the old sources and pass with the fix.

Shots (real game, PC): `.scratch/shots/after-loading-no-preference.png`, `.scratch/shots/after-hero-select-no-preference.png` (and the `-reduce` pair), against the `before-` ones beside them.

Left as is: team matches show only the two lead heroes, and `leadBackdrop` on the Versus picker is still painted over by the hero backdrop.

