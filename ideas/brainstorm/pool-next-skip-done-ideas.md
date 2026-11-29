---
status: idea
added: 2026-11-29
sim: no | size: small | blocked-by: none
---

# pool:check --next must skip ideas already in ideas/done/

`pnpm pool:check --next` printed candidates whose idea files are in `ideas/done/`: delete-split-main-css-script, nightly-push-tested-commit-too-old and per-hero-ability-tutorials. Skip any candidate whose slug exists under `ideas/done/` (see `tools/ci/pool-check-next.ts`). Acceptance: a unit test with a done slug that is not listed.
