---
status: done
added: 2026-12-13
priority: medium
---

# Gem blurb numbers drift from the sim

Player-facing gem blurbs kept the pre-retune numbers (c3fb00b03): Stone skin said 30 percent (GEM_SKIN_PM 800 is 20), Tailwind 25 percent
(GEM_TAILWIND_PM 1150 is 15), Giant and Double missile said "twice" (both 1700 pm, so 70 percent; the Giant hurtbox cap 1500 is up to 50 percent
bigger). Fixed in `src/game/app/gem-powerups.ts`, `src/game/platform/gem-guide-info.ts` and the Power-ups rows of `docs/design/element-gems.md`;
`src/game/app/gem-blurb-numbers.test.ts` derives the percentages from the core constants and fails on any "twice" or "double" in a blurb.
