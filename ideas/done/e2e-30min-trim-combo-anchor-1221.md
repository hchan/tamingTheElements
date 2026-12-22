---
title: Trim tests/e2e/combo-anchor.spec.ts by 30% or more
status: done
priority: high
added: 2026-12-21
---

Nightly measured 396 s. Cut 30% without dropping assertions.

## Outcome

Not kept: no trim reached 30%, so the spec is unchanged.

- Before (job raw-20261221-153807-short-30976e, sha 95cb605): 5 passed, 367 s job, 6m02s run, PC load1 avg 9.5 (max 11.02).
- Try 1, stride ticks (3 per frame in comboTo, 5 in the hold loop) plus screenshots only with SHOT_DIR (job raw-20261221-155307-short-c425f4): 5 passed, 324 s, load1 avg 10.4, about 12% faster (case 6 stayed 72 s: its time is camera and counter easing frames, not the tick loop).
- Try 2, the five cases on five pages of one context with Promise.allSettled (job raw-20261221-160741-short-b88247): failed twice, `page.evaluate` timed out in `raf2`. Background pages get no requestAnimationFrame in headless Chromium, so parallel pages in one context cannot work for rAF-driven specs.
- Left: the cost is frames (about 0.2 s each under SwiftShader) in settleCamera/settled, which a test cannot skip. A real cut needs fewer frames per case (a hook that advances the camera and combo easing by tick, not frame) or splitting the file across workers.
