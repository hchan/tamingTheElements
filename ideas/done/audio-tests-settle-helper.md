---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share one `settle` helper across the audio tests

`settle = () => new Promise((r) => setTimeout(r, 0))` is defined three times (sample-sfx.test.ts, sfx-unlock-failure.test.ts, sfx.test.ts). Move it to `src/game/audio/audio-testkit.ts` and import it. Leave arena-lazy-views.test.ts and online-route.dom.test.ts alone.
