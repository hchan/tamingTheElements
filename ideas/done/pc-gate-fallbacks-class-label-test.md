---
status: done
added: 2026-12-02
---

# classLabel has no test

## Problem
`classLabel` in tools/ci/pc-gate-fallbacks.ts renders a red's verdict for the PC-gate notify line. Nothing tests it. If the flaky and real notes were swapped, a real red would read "passes alone" and detection would go silent.

## Proposed fix
Add tests/repo/pc-gate-fallbacks-class-label.test.ts with exact-string checks for flaky, real and unknown.

## Test
One RedClass per verdict, exact string compare. Mutation: swap the flaky and real notes; the flaky and real cases must fail.
