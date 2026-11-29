---
status: done
added: 2026-11-29
---

# dom ECONNREFUSED reds

A builder saw 3 dom tests fail with ECONNREFUSED :3000 (arcade-versus x2, training). Reproduced red on main, 2 of 2 runs:
`pnpm exec vitest run --project dom src/game/app/arcade-versus.dom.test.ts src/game/app/training.dom.test.ts`.

Causes (the ECONNREFUSED was log noise, not the failure itself):
- arcade-versus x2: join-in (45c723de0) computed the match seed with `deps.now()` before the promise chain in `startBattle`, so a throwing
  clock threw out of the submit handler instead of reaching the error screen. Moved inside the chain.
- training: the Hitboxes toggle row made 4 buttons; the test still expected 3.
- ECONNREFUSED: `applyBackdrop` -> `loadSplashIndex` fetched `/assets/img/splash/splash.json` in happy-dom (resolves to localhost:3000). The
  call is caught, but happy-dom prints the AggregateError. Guard: `tests/setup/dom-no-network.ts` (dom project setupFile) rejects every fetch
  unless a test stubs it; the whole dom project passes with it.
