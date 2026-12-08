---
status: done
added: 2026-11-29
---

# Visual evidence for hero-facing (58d213fd4), Tour card faces and the lava/Void rim light

Headless Chromium (SwiftShader), 1280x720, dev server on port 7570 from this worktree, `?manual=1&seed=7&ff=roster24&hero=<h>&foe=<f>`, heroes placed at x=420 (P1, dir 0) and x=860 (foe, dir 4), `arena.sheets()` probe read. Screenshots (gitignored, in the authoring worktree `.scratch/shots/`, branch `worktree-agent-a7cf79135514bf33a`): `fight-abyssor.png`, `fight-nykra.png`, `fight-zephra.png`, `kindrel-lava.png`, `nykra-void-try.png`, `tour-select.png`. Scripts: `.scratch/shots.mjs`, `.scratch/tour.mjs`.

| Shot | What it shows | Wrong? |
| --- | --- | --- |
| fight-abyssor | P1 Abyssor left, head and tentacles toward the right (facing the foe); Pax right, head toward the left. Probe: abyssor flipX true, pax flipX true. | Facing correct. Abyssor is dark teal on a blue-teal water floor: readable but low contrast (silhouette only reads through its edge highlights). |
| fight-nykra | P1 Nykra left, galloping, head right; Pax right facing left. | Facing correct. Slightly soft but fine. |
| fight-zephra | P1 Zephra left, head right, wings up; Pax right facing left. | Facing correct. Small on screen (about 90 px wide) and pale on the pale-blue air floor: low contrast, not a facing issue. |
| kindrel-lava | Kindrel on the lava floor facing right with a pale blue-white halo around it; the HUD shows the fight on the fire stage. Probe: kindrel flipX false (sheet native east). | Rim light is visible and the fox separates from the dark brown floor. The halo reads a little like a soft white blob behind the body. |
| nykra-void-try | Nykra (teal) on the dark Void floor against Eternal Void, facing right. | Teal body is readable on the near-black floor. I could not tell the lavender rim by eye. The rim applied only when `firstBackdropElement` returns `void` (hero element void, floor `void`); here the floor is the Void arena through the foe, but Nykra's own element is water, so the rim may not be active in this setup. Unverified, needs a check that `floorElement` is `void` in a real Nykra-on-Void fight. |
| tour-select | World Tour hero picker: 24 cards grouped by element, each portrait over the element's tile; Nykra, Abyssor, Zephra, Kindrel show their portrait cleanly over the tile; detail panel on the right shows the portrait. | Nothing wrong. Card faces are small (about 50 px) so fine detail is lost, expected. |

## Re-shoot after the contrast merge (2026-11-29, headless 1280x720, same script, main c9bc2fdd8)

- Abyssor on the water floor: a pale rim/halo now separates the dark teal body from the blue floor; tentacles, head and trunk read clearly. Facing still correct (flipX true, head right). Verdict: resolved.
- Zephra on the air floor: the pale body now has a visible darker edge and reads against the lavender floor; still small (about 90 px) but the wings and head silhouette are legible. Facing correct. Verdict: resolved (size is a design matter, not contrast).

## Open items (resolved 2026-11-29)

- Void rim for Nykra: was a real bug (floor element was `void` only for a void hero). Fixed in 2605dee6e (`voidFight` argument to `firstBackdropElement`, unit-tested in arena-logic.test.ts); proof spec tests/e2e/nykra-void-rim.spec.ts reads `arena.floorElement()`; see ideas/done/void-rim-nykra-floor.md. Resolved.
- Abyssor/Zephra contrast: done, see above.
- Every row is now fine or fixed; no hero faces the wrong way and no Tour card face is wrong. No further code change was needed in this pass.
