---
status: idea
added: 2026-12-02
---

# status-ring tide test: run the idle-noise sweep only in reduced motion

## Problem

tests/e2e/status-ring.spec.ts "tide" pixel test takes 3.6 min on the PC (216 s of 300 s). The 10-shot idle-noise sweep feeds `worstNoise`, which only the reduced-motion bound uses.

## Proposed fix

Run the sweep only when `reduced` (about 2 min saved in normal mode); keep the single `noise` window otherwise.

## Test

`pnpm e2e -- tests/e2e/status-ring.spec.ts` on the PC: tide (normal) well under 2 min, all green.
