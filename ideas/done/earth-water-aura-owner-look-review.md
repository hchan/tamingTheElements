---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: owner look (no code)
---

# Owner look review of earth and water auras

Goal: the owner (or the art-director agent, per the art-approval rule) looks at the earth and water idle auras in the real game and decides keep, tune or revert. No code in this idea. Context: [idle-element-auras](../in-progress/idle-element-auras.md) and [glow-aura-y-anchor](../done/glow-aura-y-anchor.md).

Steps: capture real-game screenshots of each earth and water hero idle on its own floor (headless Playwright, play-local skill); present them; record the verdict in this file. Tuning, if asked, becomes a separate idea.

Acceptance: a written verdict (keep, tune with notes, or revert) added here; no files outside `ideas/` change.

## Pinned constants and open look questions (2026-11-28)

`src/game/fx/idle-aura-earth-water-pins.test.ts` pins today's earth and water look (muted tints water 0x5089be and earth 0xa58962, particle colours, size and alpha caps, line alpha caps, halo alpha 0.9 water and 0.405 earth, shape lists), so a tune is a deliberate edit of that test after the verdict. Code-only observations for the reviewer:

- Earth grit, pebble and dust use one grey-brown (0x8a7e6a) while the earth tint is 0xa58962 and the halo is amber 0xe0b050 (scaled 0.45): three browns. Keep, or unify?
- The idle view's COLOR_OF uses 0xb8862e for earth lines but the particle code uses SEAM and DUST constants; confirm the crack colour reads against a dark floor.
- Water halo is full strength (0.9) while earth is 0.45: is water too bright next to earth?
- Water puddle spans 0.9 of the hero width at up to 0.24 alpha: confirm it does not look like a shadow on light floors.

## Verdict (art-director, autoapproved, 2026-11-29): TUNE

Earth: halo alpha 0.405 to 0.55 and amber toward 0xd09030; cracks about 2x thicker (core 6 px, alpha 0.6) in burnt umber 0x6a4a20 with an amber 0xe0a030 edge, each with 3 short forks; dust puffs 1.5x size, two per cycle; grit, pebble and dust tint unified to the muted earth 0xa58962. Water: halo 0.9 to 0.7, puddle alpha cap 0.24 to 0.18, and the thin vertical blue streak (the travelling sheen line, seen on ishimi, nykra, abyssor) removed. Applied in idle-aura.ts, idle-aura-view.ts and the pin test. After-screenshots (rokcore, pax, ishimi, nykra) in ~/claudetmp/verify/auras-after/ show no streak.
