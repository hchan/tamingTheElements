---
status: done
added: 2026-11-27
source: qa-r110-findings.md #8
---

# Gale call-outs overlap (QA r110 #8)

Desktop: the "GALE +20%" call-out is half hidden behind the "GALE 10" weather box under the foe tag strip, while a separate "Gale!" floats mid-arena at the same moment. Fix idea: merge the weather bonus and the call-out into one pill, placed clear of the tag strip.

No grep hit on main for a merged pill (the call-outs live in the arcade HUD and defence FX). Needs a desktop screenshot (Playwright, headless) before and after. Art and layout only; no sim change.

## Done

The badge/chip overlap was already fixed (clearOfChips). The called line now sits directly under the weather badge (same x), no longer mid-arena. Test: weather-view.test.ts. Screenshots .scratch/gale/before.png, after.png.
