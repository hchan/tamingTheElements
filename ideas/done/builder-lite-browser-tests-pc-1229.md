---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
---

# The builder quick check leaves browser tests to the PC

## Goal

`gate:builder-lite` ran a changed `tests/browser/*.browser.test.ts` on the Mac, where Playwright's Firefox cannot start (`ideas/done/verify-firefox-playwright-launch-macos.md`), so every branch that touched the determinism browser test ended in `fail` with nothing wrong in it.

## Files

`tools/ci/builder-lite.ts`, `tests/repo/builder-lite.test.ts`.

## Outcome

The quick check skips changed browser tests and prints the `test:browser:pc` command that runs them on the PC. It never counts them as passed.

Test: `tests/repo/builder-lite.test.ts`.
