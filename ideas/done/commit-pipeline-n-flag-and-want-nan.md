---
status: done
priority: low
added: 2026-12-08
---

# commit-pipeline `--n=2` and pool-queue-depth `--want abc`

`commit-pipeline.ts` ignored `--n=2` (only the spaced form counted); `pool-queue-depth.ts --want abc` printed `maxLaunch: null`. Use flagValue for `--n`; reject a bad want with exit 2 via an exported `parseWant`.
