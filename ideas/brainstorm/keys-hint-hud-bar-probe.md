---
status: idea
added: 2026-12-02
sim: no
size: S
---

# Test probe for HUD bar rectangles

## Problem

The keys-hint spec checks the HUD bars against the top 100 logical px as a proxy, because no probe exposes the bar rectangles.

## Proposed fix

Add a test-only `__TTE__` probe for the HUD bar rectangles.

## Test

The keys-hint spec uses the probe instead of the 100 px proxy.
