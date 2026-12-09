---
status: done
added: 2026-12-01
source: builder reports c4
---

# pool:check claim lost on launch pacing for already-running builders

Builders run `pool:check <slug> --claim --no-wait` after the coordinator launched them; launch pacing returned exit 19 and the claim was never recorded (6 of about 10 builders in one night), removing shared-file and sim-slot protection. Fix: `--launched` skips pacing (warning printed) and always records the claim; 11, 12 and 23 refusals stay hard.
