---
status: done
added: 2026-12-21
priority: high
---

# Slim headless-fixed-tick-shots e2e (e2e-30min-headless-fixed-tick-shots-1221)

The 2026-12-21 nightly measured tests/e2e/headless-fixed-tick-shots.spec.ts at 368 s over 13 tests (one worker).
Each test pays a page load plus a SwiftShader shot (14-43 s), and the per-element tests assert only "PNG over 2 kB, no page error".

## Outcome

tests/e2e/headless-fixed-tick-shots.spec.ts goes from 13 tests to 6. Banner and super shots stay on the fire and earth floors (water and air
floors differ only in art; per-element tile floors are shot by tests/e2e/arcade-floor-contrast-shots.spec.ts on all four elements); one
mirror-foe cue (water, hero-independent) instead of four; the camera-shake on and off checks move into the streak-fan test (one landHit
instead of three, same assertions on `shaking()` and `shakeX`). Hit-stop and light-hit tests are unchanged. Before on the PC (sha 4e3a4e3,
1 worker): 13 passed, 327 s summed test time, 6m06s wall. After: see the commit report (numbers recorded in the WP report).
