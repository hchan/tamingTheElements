---
status: done
added: 2026-12-01
---

# Split src/game/platform/test-hook.ts

## Problem

`src/game/platform/test-hook.ts` (the `__TTE__` e2e hook) had grown to 387 lines. It mixes the probe type surface with
three runtime leaf helpers (`listenerCount`, `teardown`, `counted`) that do not depend on the hook.

## Proposed fix

Move the `ComboProbe` interface and the listener tally, teardown latch and `counted` wrapper into a sibling module
`test-hook-support.ts`. `test-hook.ts` re-exports all four names, so every import path and the `__TTE__` shape stay the
same; it drops to about 320 lines.

## Test

`src/game/platform/test-hook-support.test.ts` checks the re-exports are the same objects, that `counted` tallies adds and
removes while forwarding them and binding methods, and that `teardown` starts resolved. Mutating `counted` (no tally on
add) makes it fail.
