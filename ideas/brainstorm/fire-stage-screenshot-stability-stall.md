---
status: idea
priority: low
added: 2026-12-09
---

# Fire stage screenshot stalls on "element to be stable"

In `tests/e2e/arcade-floor-contrast-shots.spec.ts` ('border tuning shots on the arcade fire stage') one run stalled in `locator.screenshot`
"waiting for element to be stable" until the 60 s timeout; the retry passed in 35 s.

Investigate: an animation keeping the element unstable. Consider `animations: 'disabled'` on the screenshot or a settle wait via `__TTE__.settled()`.
