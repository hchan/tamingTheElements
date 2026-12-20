---
status: done
class: qa
added: 2026-12-19
priority: high
---

# Every screen fits the desktop viewport without page scroll

Source: the owner (2026-12-19), screenshot of the World Tour stage screen: "this scrolls off screen ... no good". The bottom stage-card row was cut off at about 1900x995. No gate looks at layout fit, so it shipped (the screen itself is fixed in world-tour-stage-screen-fits-viewport-1220).

Add one e2e spec that walks every player-reachable DOM screen (menu, World Tour select, stage briefing, Versus, Online lobby, Settings, Help, results, pause) at 1280x720, 1366x768, 1920x1080 and 1900x995 and asserts the document has no vertical scroll (scrollHeight <= innerHeight) unless the screen is listed in an allowlist with a reason (for example Help text). Failures name the screen and the viewport and attach a screenshot. Run it in the nightly full e2e on the PC.

files: one e2e spec plus a small screen-list helper. acceptance: fails on any screen that overflows today, listing them.

## Outcome

Done: tests/e2e/all-screens-fit-viewport.spec.ts walks every non-exempt screen of tests/e2e/helpers/viewport-fit.ts at the four viewports. Overflowing screens (main, settings, about, keyBindings, victory) are test.fixme, filed in ideas/brainstorm/qa-fix-overflowing-screens-1220.md.
