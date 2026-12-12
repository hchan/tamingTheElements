---
status: done
added: 2026-12-12
sim: no
size: S
priority: low
---

# wall-tuck right gap red (nightly 20261212-101447-full-c1ba55)

status: idea
priority: medium

Red: tests/e2e/wall-tuck-shots.spec.ts:9 right gap 52.3 (> 8) in nightly job 20261212-101447-full-c1ba55.
Cause: nightly ran before the fix; fixed by 0e7dd2988 (wallSettleX, merged 2026-12-12 07:43 -0700), after the nightly's base. Rerun on current main (snapshot base 7c22c80) passed 1/1.
