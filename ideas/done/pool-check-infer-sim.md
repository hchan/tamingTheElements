---
status: done
added: 2026-11-30
---

# pool:check --next: infer sim instead of printing sim=unknown

`pnpm pool:check --next` printed `sim=unknown` for most ideas with no `sim:` front matter. Infer it in `tools/ci/pool-check-sim.ts`: front matter `sim: yes|no` wins; a body naming src/core, SIM_VERSION, goldens, baselines or ability/balance data is yes; unknown only when the body has vague sim words (balance, ability, replay) without a concrete target; otherwise no. Tests in tests/repo/pool-check.test.ts.
