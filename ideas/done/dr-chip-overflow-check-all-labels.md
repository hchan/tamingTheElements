---
status: done
added: 2026-12-01
---

# Check every HUD status chip label fits CHIP_W

sim: no | size: S

## Problem

The DAZE IMMUNE chip label overflowed CHIP_W; only that label was fixed, so other labels could overflow unnoticed.

## Proposed fix

Add a unit check that bounds every HUD status chip label against CHIP_W (char count and font metrics).

## Test

Unit test iterating all chip labels and asserting each fits CHIP_W; it fails with a deliberately long label.
