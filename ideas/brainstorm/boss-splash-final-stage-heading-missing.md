---
status: idea
added: 2026-12-10
priority: medium
---

# Boss splash image misses the "Final stage" heading

The World Tour boss splash screenshot shows only "The Eternal Void" and its subtitle; the "Final stage" heading above them does not appear.
Spec: tests/e2e/tour-boss-splash-shot.spec.ts.

- Check whether the heading is not rendered, rendered off-canvas, or captured before it fades in.
- Fix in the splash view, then re-take the shot from the real game and read it.
- Acceptance: the shot shows heading, title and subtitle; the spec asserts the heading text.
