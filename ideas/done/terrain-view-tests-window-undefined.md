---
status: done
added: 2026-11-29
---

# terrain-view chip/parts tests fail: `window is not defined` in terrain-floor.ts

sim: no | size: small | blocked-by: none

On main, `pnpm exec vitest run src/game/fx/terrain-view-parts.test.ts src/game/fx/terrain-view-chips.test.ts` fails 24 of 24 in the `core` project with `ReferenceError: window is not defined` at `src/game/fx/terrain-floor.ts:100` (`tune()` reads `window` when `import.meta.env.DEV`). Found by the idle-aura-paint-split builder; the parts file also fails on the base commit.

Fix: guard the access (`typeof window !== 'undefined'`) or inject the tune source, so the tests run in the core project. Keep the tune hook working in the browser. Acceptance: both test files green under `vitest run`, plus typecheck and eslint of changed files. Check whether `git log` shows a recent commit (194fa0fad autotile borders, 6e24f1005 chip icon) introduced it; the nightly gate may have it recorded as known-red already.
