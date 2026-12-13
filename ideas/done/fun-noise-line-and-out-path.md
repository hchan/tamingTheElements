---
status: done
added: 2026-12-12
priority: low
---

# fun-noise: pure metric line and default out path

- **Files:** tools/ci/fun-noise.ts, tools/ci/fun-noise-pure.ts, new tests/repo/fun-noise-pure.test.ts (or extend the existing one)
- **Goal:** move the per-metric console line into pure `noiseLine(ts, aiLevel, row, blocks)` and the default output path into pure `funNoiseOutPath(ts, aiLevel, out?)`.
- **Test:** exact line for a fixed row, NaN prints "NaN", default path `out/fun-noise-2v2-ai4.json`, `--out` wins.
- **Acceptance:** line unchanged; tests pass; no src/core.
