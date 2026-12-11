---
status: done
added: 2026-12-08
sim: no
size: S
---
# weather-particles-view test: one Emitter cast

src/game/fx/weather-particles-view.test.ts had 3 `as unknown as Emitter` casts (plus a `{} as Emitter`). Add one file-local `asEmitter(stub)` helper holding the only Emitter cast and route all through it (no generic type params). Assertions unchanged. Acceptance: Emitter-cast count 1; vitest for the file passes.
