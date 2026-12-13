---
status: done
added: 2026-12-13
---

# Guard hardening: HUD Arial case, CSS motion longhands

`tests/repo/hud-no-arial.test.ts` now flags `arial` in any case (`/\barial\b/i`, so `ariaLabel` passes), with a self-test and a more-than-10-files scan check.
`tests/repo/css-reduced-motion.test.ts` now treats non-zero `transition-duration` / `animation-duration` and all `-webkit-` forms as motion, with a self-test.
`animation-delay` stays out of scope. Both tree scans pass on the current tree.
