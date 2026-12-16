---
status: done
added: 2026-12-15
priority: medium
Sim: no
---

# E2E proof: hero facing stun cross-up

`tests/e2e/hero-facing-stun-crossup.spec.ts` was red on the PC on its first run (no stun read: `ccFx` only updates on a rendered frame). Fix: `await frames(page)` before the `ccFx()` read. Long gate: visual, about 50 s.

- Before (red, both attempts): e2e ran on: PC (queue job raw-20261215-232706-short-adc2d2, short lane, sha 0a43e26 = snapshot of HEAD 492a6f9) -> exit 1
- After, run 1 (green): e2e ran on: PC (queue job raw-20261216-002653-short-27a866, short lane, sha 3d632d2 = snapshot of HEAD 979478b) -> exit 0
- After, run 2 (green, PC job 20261216-003602-short-8f5d8e): e2e ran on: PC (queue job raw-20261216-002653-short-27a866, short lane, sha 3d632d2 = snapshot of HEAD 979478b) -> exit 0 (the router printed run 1's job id again)
