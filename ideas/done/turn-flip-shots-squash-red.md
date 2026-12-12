---
status: done
priority: high
added: 2026-12-12
---

# turn-flip-shots-squash-red: red in the full PC e2e run on 23b4d5455

## Cause

Spec only; the product turn flip (src/game/views/turn-flip.ts) is correct. On the PC (SwiftShader) one sampled step
(stepLive, two rAFs, sheets()) costs about 0.8 s, and a canvas screenshot about 11 s. The spec screenshotted inside its
40-step loop and always ran all 40 steps, so it exceeded the 60 s test timeout (a stall also makes the pose clock jump
100 ms, skipping the 90 ms flip).

## Fix

Sample in one in-page loop with no screenshot, stop once the width dipped under 60 % and recovered over 85 %, and take the
narrowest-frame screenshot last (sampling stops on the first narrow frame so the clock stays frozen on the squash).

## Result

PC reruns on a75491ccb: 1 passed, 33 s, twice (jobs 20261212-144423-short-95f951, 20261212-144510-short-a9a759).
Before: timeout on the old spec (job 20261212-140528-short-13478e); flaky on the intermediate versions.
