---
status: done
added: 2026-12-20
priority: low
---

# Trim the big per-hero/per-ability e2e loops (e2e trim, owner top priority)

Goal: nightly e2e 15-30 min. Trim four specs to one representative hero or ability per element (or per distinct code path), keep every unique assertion:

- `hero-facing-sweep.spec.ts` (about 300 s, 24 heroes x 2 sides): now fiara, abyssor, zephra, quarrak, echo. The native-facing table rule for all heroes stays pinned by `tests/repo/native-facing-is-native-west.test.ts`.
- `ability-fx.spec.ts` (about 179 s): the 16 cast-shot cases are 5 (rock-pellet, strangling-branches, crimson-fire, curomo-primary, ishimi-blast); buff, snag, heal, ceiling and per-element super tests unchanged.
- `cc-fx-shot.spec.ts` (74 s): the screenshot loop is one boot asserting each CC's overlay kind; the numeric rise-tilt test is untouched.
- `roster24-pick.spec.ts` (50 s): 4 heroes, one per element (kindrel, nykra, quarrak, zephra).

Outcome: see the commit "trim ..." for measured seconds before and after.

2026-12-21 (owner): full e2e accepted at under 45 min (measured 38.3 min); 30 min is a soft target. Priority lowered to low; resume only if a measured full run exceeds 45 min.

## Outcome

Shipped: merge 268245ba1.
