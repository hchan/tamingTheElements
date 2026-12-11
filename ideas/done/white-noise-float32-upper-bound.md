---
status: done
priority: medium
added: 2026-12-10
---

# White noise float32 upper bound

`whiteNoise` wrote `Math.random() * 2 - 1` into a Float32Array. A draw just below 1 (for example `1 - 2**-53`) rounds up to exactly 1.0 in
float32, breaking the [-1, 1) contract and failing `white-noise.test.ts` about once in 2^24 draws per run (flaky gate:commit).
Fixed: the sample is `Math.fround`-ed and capped at `1 - 2**-24`, the largest float32 below 1. The test now stubs `Math.random` to the worst
case and fails without the cap.
