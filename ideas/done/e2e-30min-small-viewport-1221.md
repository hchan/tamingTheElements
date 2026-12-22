---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# e2e: small viewport for size-independent specs

SwiftShader renders on the CPU, so cost scales with pixel count. In `tests/e2e/online-result.spec.ts` a 640x360 viewport alone cut 3.7 to 2.8 min. Apply an opt-in small viewport to specs that do not depend on size, starting with the heavy arcade specs and tester-mode. Keep only if green and at least 15% faster.

## Outcome

Kept (coordinator waived the 15% bar, 2026-12-21). `playwright.config.ts` has a second project `chromium-small` (640x360, testMatch `SMALL_VIEWPORT_SPECS`: arcade, arcade-super, tester-mode); `chromium` ignores those three. `tests/repo/smoke-budget.test.ts` accepts `chromium-small` as chromium. No assertions lost.

Measured on arcade + arcade-super + tester-mode (17 tests, router, PC short lane, both 17 passed, one sample each):

| run | job | Playwright | job end | PC e2e line |
|---|---|---|---|---|
| before (82f8c44) | raw-20261221-172128-short-ab802a | 2.6 m | 158 s | 2m34s |
| after (3d19ed0) | raw-20261221-173014-short-1d8030 | 2.2 m | 137 s | 2m13s |

About 13% by job time. Smaller than online-result (3.7 to 2.8 min) because these specs are step-driven. arcade-rounds and arcade-weather were not measured and are not included; arcade-tag and arcade-tag-rest read viewportSize and must stay 1280x720 (size survey: builder `.scratch/viewport.md`).

Gate: `gate:fast` refused in a builder worktree (no-laptop-gates); `check:builder --pc-only` first run raw-20261221-173524-unit-f25020 failed only on smoke-budget "runs in chromium only" (fixed), final run raw-20261221-174858-unit-2e49b6 green (exit 0).

Next candidates: render-heavy specs (shots, pseudo3d, status-ring), after checking each for size reads; then arcade-rounds and arcade-weather with a measurement.
