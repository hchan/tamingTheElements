---
status: in-progress
class: test
added: 2026-12-20
priority: high
---

# Viewport-fit screen list and scroll probe (no-PC part of qa-viewport-fit-all-screens)

Typed list of every router screen with an exempt reason where a screen may scroll or is not a DOM page, the four desktop viewports (1280x720, 1366x768, 1920x1080, 1900x995) and a page-scroll helper, in `tests/e2e/helpers/viewport-fit.ts`; `tests/repo/viewport-fit-list.test.ts` fails when a router route is missing from the list. The e2e spec that walks it is the open slice of [qa-viewport-fit-all-screens](../brainstorm/qa-viewport-fit-all-screens.md) (needs a test-tiers entry and the PC).
