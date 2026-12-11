---
status: done
sim: no
size: S
priority: low
added: 2026-12-08
---

# showcase-srcset-error-fallback-test

Dom test for `menu-showcase.ts`: with `VITE_SD_ART=1` images carry a webp srcset; the one-time `error` handler drops srcset and falls back to the `...Large.png`. Env off: no srcset. No source change.
