---
status: done
sim: no
size: S
added: 2026-12-08
---

# --n parsing via shared flagValue

tools/ci/e2e-runs.ts, commit-pipeline.ts and pc-greens.ts each hand-write the same `--n` parsing with indexOf. Replace with the shared `flagValue` from ./flag-arg, behaviour identical (flag last gives NaN, usage exit 2).
