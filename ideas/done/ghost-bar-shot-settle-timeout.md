---
status: in-progress
priority: high
added: 2026-12-12
---

# ghost-bar-shot e2e times out on settle-to-zero and screenshot (red before the hotkey remap too)

## Problem

Cause (measured on the PC, diag spec): the product is fine (the ghost drains to 0 within about 3 polls; rAF stays at 15 ms). Each `page.screenshot` takes about 11 s on the SwiftShader PC (clip or full, 1920x1080 canvas), so the screenshot-based `expect.poll` (20 s) got two tries and the 60 s test timeout hit after four shots.

## Proposed fix

Wait for the drain on HUD frames (120 rAFs, no screenshot polling), then one screenshot assertion; test timeout 180 s like arcade-tag.spec.ts.

## Test

`corepack pnpm e2e -- tests/e2e/ghost-bar-shot.spec.ts` twice green on the PC.
