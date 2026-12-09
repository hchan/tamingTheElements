---
status: done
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

Probe added (keys-hint-hud-bar-probe): `window.__TTE__.hudBars()` returns `[{life, super}, {life, super}]` (team 0 first), each a `{x,y,w,h}` rect in Hud logical px (1280 x 720, top-left origin; `super` is null outside the arcade HUD). A spec reads it with `await page.evaluate(() => window.__TTE__.hudBars())` instead of the top-100px proxy; the spec switch is a later PC package.
