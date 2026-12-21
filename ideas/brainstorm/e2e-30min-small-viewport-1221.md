---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# e2e: small viewport for size-independent specs

SwiftShader renders on the CPU, so cost scales with pixel count. In `tests/e2e/online-result.spec.ts` a 640x360 viewport alone cut 3.7 to 2.8 min. Apply an opt-in small viewport to specs that do not depend on size, starting with the heavy arcade specs and tester-mode. Keep only if green and at least 15% faster.

## Result (2026-12-21): reverted, under the 15% bar

Change tried: playwright.config.ts project `chromium-small` (640x360, testMatch arcade, arcade-super, arcade-rounds, arcade-weather, tester-mode; `chromium` testIgnore of the same). Measured on arcade + arcade-super + tester-mode (17 tests), router, PC short lane, both green:

| run | job | Playwright time | job end | PC e2e line |
|---|---|---|---|---|
| before (82f8c44) | raw-20261221-172128-short-ab802a | 2.6 m | 158 s | 2m34s |
| after (3d19ed0) | raw-20261221-173014-short-1d8030 | 2.2 m | 137 s | 2m13s |

Gain 13% by job time (21 s of 158 s), about 15% by rounded Playwright time: below the 15% keep bar, one sample each, and these specs are step-driven, so render cost is a smaller share than in online-result. Size-dependence survey: `.scratch/viewport.md` of the builder worktree (arcade-tag and arcade-tag-rest read viewportSize and cannot move). Next: try it on render-heavy specs (shots, pseudo3d, status-ring) or add `--workers` first.
