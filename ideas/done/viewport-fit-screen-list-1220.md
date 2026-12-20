---
status: done
class: test
added: 2026-12-20
priority: high
---

# Viewport-fit screen list and scroll probe (no-PC part of qa-viewport-fit-all-screens)

Typed list of every router screen with an exempt reason where a screen may scroll or is not a DOM page, the four desktop viewports (1280x720, 1366x768, 1920x1080, 1900x995) and a page-scroll helper, in `tests/e2e/helpers/viewport-fit.ts`; `tests/repo/viewport-fit-list.test.ts` fails when a router route is missing from the list. The e2e spec that walks it is the open slice of [qa-viewport-fit-all-screens](../done/qa-viewport-fit-all-screens.md) (needs a test-tiers entry and the PC).

## Outcome (2026-12-20)

The remaining slice, the e2e spec that walks the list, is on main as `tests/e2e/all-screens-fit-viewport.spec.ts` (a55157b7c), listed as P2 in `tools/ci/test-tiers.json`. The overflow fixes it exposed landed in 4c2cc1347 (menu, settings and about screens). The list itself stays pinned by `tests/repo/viewport-fit-list.test.ts`.
