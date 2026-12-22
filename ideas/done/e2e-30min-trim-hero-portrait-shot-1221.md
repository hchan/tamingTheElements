---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---
# e2e-30min-trim-hero-portrait-shot-1221

Owner top priority: a full e2e run of 30 min or less. Cut the wall time of tests/e2e/hero-portrait-shot.spec.ts by at least 30 % (tools/ci/e2e-durations.json says 125 s, stale) without losing coverage of product behaviour that has no unit test. Measure on the PC before and after with the same command; keep 1 frame wait where state updates only on a rendered frame.

## Attempt 1 (missed, spec reverted)

By default only ONE slot runs per day (here pax vs sindarosa), so the spec is boot plus 4096 px atlas load, not sampling.
- Baseline: test 17.7 s, run 28.9 s, job 20261221-151137-short-27a777, PC load 7.2.
- After (fight samples 40/10+260/6+200/8 -> 40/20+260/10+200/10, atlas poll intervals [100]): test 15.2 s, run 25.7 s, job 20261221-152303-short-9ea212, PC load 8.5. Cut 14 % (test), 11 % (run). Below the 30 % bar, so reverted.
- Next lever: the boot and atlas load itself (lower-res atlas in test builds, or preloading the two sheets), not the sampling.
