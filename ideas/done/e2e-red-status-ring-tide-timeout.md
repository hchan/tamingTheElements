---
status: done
added: 2026-12-15
priority: high
---

# status-ring tide (reduced motion) test hit the 300 s timeout in the nightly

Nightly full e2e on d8d6dd8: tests/e2e/status-ring.spec.ts:109 "status ring tiles differ from no-status crops, tide (reduced motion)" failed with "Test timeout of 300000ms exceeded."

Hypothesis: not a hang but a slow per-shot loop (about 22 clipped screenshots plus 15 base64 pixelDiff round trips, SwiftShader on a loaded PC); earlier splits (2026-12-02) left it near the limit. Fix: fewer shots/diffs, or split the sweep from the motion windows.
