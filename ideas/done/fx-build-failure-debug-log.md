---
status: done
sim: no
size: XS
added: 2026-12-08
---

# Log fx build failures at debug level

`floor-light.ts` and `stage-noise.ts` set `broken = true` silently when building throws. Bind the error and `console.debug('<what> unavailable', err)` once per catch, like `softenHaze` in weather-particles-view.ts. Behaviour otherwise unchanged (effect stays off, no retry).
