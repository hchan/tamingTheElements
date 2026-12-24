---
status: idea
added: 2026-12-24
priority: low
class: visual
---

# The versus montage and hero-select art are hard to see

Seen in the real-game shots taken for versus-montage-go-live-1224 (`tests/e2e/vs-montage-steps.spec.ts`). All text is readable, but:

- Versus loading: the stage intro art shows only as a tint inside the thin heading strip, and the montage adds only centring, letter spacing and a glow. No hero names or portraits are revealed. `screen-backdrop.css` overrides most of `vs-montage.css` there.
- Hero select: the lead hero's splash art is mostly covered by the picker panels.

Also tidy: stale `?ff=vsMontage` comments in `src/ui/screens/arcade-versus.ts` and `src/ui/styles/vs-montage.css`, and `leadBackdrop` on the Versus picker is now painted over by the hero backdrop.
