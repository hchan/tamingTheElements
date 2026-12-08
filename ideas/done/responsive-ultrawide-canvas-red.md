---
status: done
added: 2026-12-02
sim: no
size: S
---

# Responsive spec red at 2560x1440 and 3440x1440 (canvas backing store)

## Problem

The nightly on 2d88847 is red at tests/e2e/responsive.spec.ts:87 (`expect(r.bw).toBe(1280 * res)`, an equality failure at 2560x1440 and 3440x1440). The nightly marks the spec as touched since d31e94f, which switched the expectation to `pickResolution(dsf, w, h)`.

## Proposed fix

Find out whether the canvas-fit code (src/game/boot/viewport.ts, the wide view) or the spec's expectation is stale, and fix the right one.

## Test

Rerun tests/e2e/responsive.spec.ts on the PC.

## Findings

The nightly on 2d88847 predates d31e94f (161 commits earlier), which already replaced the stale expectation `vp.dsf <= 1.5 ? 1.5 : ...` with `pickResolution(dsf, w, h)` (a 1x 1440p window renders at 2, support-1440p-display). Canvas-fit code was right; the old spec expectation was stale. No further change needed: on the PC, 8 of 8 viewports pass at main (sha 3aecb06 = main plus this idea file), including 2560x1440 and 3440x1440. The arena demo at 3440x1440 stays a centred 16:9 canvas.
