---
status: done
added: 2026-11-29
size: S
---

# pool:check --next drops slugs whose idea says sim: yes or carries a done progress note

Several candidates listed by `--next` were already done (progress note) or sim-bound (`Sim: yes` line, e.g. the support slices B-D, qa-hero-ouroth-wyrm-coil) and cost a look each. Parse the idea's `sim:`/`Sim:` line and `## Progress` notes and hide or tag them. Extends the earlier pool-next work (tools/ci/pool-check-next.ts, tests/repo/pool-next.test.ts).
