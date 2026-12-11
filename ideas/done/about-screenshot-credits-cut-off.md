---
status: done
added: 2026-12-10
priority: medium
---

# About screenshot cuts off the credits at the bottom

The About screen screenshot ends before the credits list is complete; the last lines are clipped at the bottom edge.
Spec: tests/e2e/about-backdrop-shot.spec.ts.

- Decide whether the screen needs scrolling, a taller viewport for the shot, or a full-page capture.
- Check the DOM layout at the desktop viewport for a clipped container (overflow hidden, fixed height).
- Acceptance: a real-game shot shows every credit line; the spec asserts the last credit is visible.

Fixed spec-only: tests/e2e/about-backdrop-shot.spec.ts scrolls the last credit into view, asserts toBeInViewport (ratio 0.95), and takes a fullPage shot. No CSS change.
