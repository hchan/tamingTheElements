---
status: idea
added: 2026-11-28
---

# status-ring "draw, stack and clear" times out every run

PC short run 2026-11-28 (main c3d6b8c): `tests/e2e/status-ring.spec.ts` "status rings draw, stack and clear" failed 4 of 4 attempts (normal and reduced motion, with retries), each at about 2.7 min, so it is consistent, not load noise. Already recorded in known-red.json (see ideas/done/status-ring-reduced-motion-tide-flaky.md for history). Next step: find what the test waits for and why it never arrives.
