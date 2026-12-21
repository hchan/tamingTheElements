---
status: idea
added: 2026-12-21
priority: high
---

# Trim tests/e2e/responsive.spec.ts further (nightly e2e under 30 min)

Goal: cut the test-seconds of the always-nightly responsive spec. It was ~166 s at the e7d792b nightly (8 viewports); the P2 demotion
(d8efe4670) already moved six widths to responsive-wide.spec.ts, so what is left is two viewports x two tests plus the resize test.
Technique: reuse one booted page across the two viewports with `page.setViewportSize` for the menu/help/garrison/battle case, keep a fresh boot for
the case that asserts initial layout. Keep @smoke on the core case, drop no cited assertion, add no waitForTimeout. No phone/portrait/touch cases remain.

## Outcome

Open.
