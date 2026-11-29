---
status: done
added: 2026-11-29
---
# Hero idle sprite vs stage floor luminance measure

Goal: a read-only tool that prints, per hero, the WCAG-style luminance contrast ratio between its baked idle sprite (alpha-weighted body mean, and the rim of opaque pixels next to transparent ones, where pale halos live) and the mean luminance of the floor of its own element's stage (public/assets/img/arenafloor.png, order fire, water, earth, air), and flags pairs under 1.5. Air and earth are the suspected low-contrast cases for pale sprites and halos.

Files: tools/assets/hero-floor-contrast.ts (run `pnpm exec tsx tools/assets/hero-floor-contrast.ts [--all-floors] [--json] [--min 1.5]`). Read-only: no src/core, no sim, no art, no browser.

Caveat: ESTIMATE. Floor and sprite are flat means; the real game adds tints, shadows, weather and the hero outline, and a floor has dark and light patches (the table also prints the floor p10/p90 spread). A flag is a prompt for a real-game screenshot, not a verdict.

Accept: tool prints the table and exits 0; pairs under 1.5 are marked; eslint and typecheck clean.

Done: e8710ceba
