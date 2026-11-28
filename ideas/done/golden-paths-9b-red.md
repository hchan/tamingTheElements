---
status: done
added: 2026-11-28
---

# golden-paths 9b red

Nightly 8057dd3 (and a router re-run) failed tests/e2e/parity/golden-paths.spec.ts "9b. game master presets ...": `locator.click` on `#enterPortalContainer` timed out at 30 s ("element is not enabled").

Cause (spec side): commit 90bf75b4b (a11y7) set `aria-disabled="true"` on not-ready garrison mode buttons, which stay clickable so the click can alert why. Playwright treats aria-disabled as not enabled, so the plain click never fired. Product behaviour is intended. Not shared with the a11y.spec.ts chapter-3 save red (not examined).

What shipped: the spec's click on the not-ready portal button is now `click({ force: true })` with a comment. Before: 3 of 3 red (PC, short lane). After: 3 of 3 green (PC jobs 20261128-212016-short-df310f, 20261128-212157-short-654a2a, 20261128-212229-full-0a7be8).
