---
status: done
added: 2026-11-30
---

# hero-floor-contrast helper tests

`tools/assets/hero-floor-contrast.ts` had no test and ran its main body on import. Export `lum` and `ratio`, guard the main run with `import.meta.main`, and pin ratio(white, black) = 21, ratio symmetric, lum(0,0,0) = 0 in `tests/repo/hero-floor-contrast.test.ts`. Analysis tool only; no art generation.
