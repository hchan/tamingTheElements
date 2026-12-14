---
status: done
priority: medium
added: 2026-12-14
sim: no
size: S
---

# p3d-iced-shatter-shards

Goal: Give the `'crack'` break (iced or locked ending) pieces in `ccReleaseParts`. About 6 frost `'chip'` pieces in `FROST_COLOR` burst outward. Near pieces move down the screen and grow, are drawn in front of the hero, and fade. Far pieces move up and shrink, and are drawn behind the hero. This copies the near and far rule of `addOrbit`. Pieces stay within `CC_TIER_CAPS` and only fixed hash values are used. Under reduced motion they fade where they are.

Files: src/game/fx/cc-fx-parts.ts, src/game/fx/cc-fx-parts.test.ts

Test: New cases in `cc-fx-parts.test.ts`: a crack adds pieces with both front and behind ones, the count respects each tier's cap, nothing is left after `releaseTicks('crack')`, and reduced motion keeps positions still.

Acceptance: Unit tests and `gate:fast` are green. A real-game screenshot strip of a freeze breaking.

## Findings

- Built in `ccReleaseParts` (`release === 'crack'`): 6 `'chip'` pieces in `FROST_COLOR`, phases `(i + 0.5) / 6` plus a hash01 jitter of at most 0.04 (keeps 3 near, 3 far). Near pieces fall, grow and are in front; far pieces rise, shrink and are behind. Alpha fades `0.9 * (1 - u)`. Reduced motion: fixed radius, no rise or growth, fade only.
- The crack beat is 100 ms = 5 ticks (`releaseTicks`), so tests use age 2 for a live beat.
- Not done: the real-game screenshot strip needs a spec or script outside the two files this WP may edit.
