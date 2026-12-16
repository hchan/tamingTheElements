---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Stale claims audit: TESTING, OPTIMISTIC-CI, ARCHITECTURE, DETERMINISM

Audit of docs/TESTING.md, docs/OPTIMISTIC-CI.md, docs/ARCHITECTURE.md and docs/DETERMINISM.md against the repo (REPO-MAP skipped). Result: no verifiably wrong claim found, so no doc edit.

| Claim | Evidence | Fix |
| --- | --- | --- |
| Every backticked `tools/`, `tests/`, `src/` path, relative link and `pnpm` script name | scripted existence check against git ls-files and package.json; the only misses are runtime outputs (`tte-gate/*`, `out/*.json`, `.claude/*.on` flags, remote PC lanes), git refs, `war/` legacy paths and `scenes.js`/`topHUD.js` (legacy names in historical context) | none |
| Fixed step: 50 Hz, 250 ms clamp, at most 5 ticks per frame | `src/game/loop/fixed-step-driver.ts`: `MAX_FRAME_MS` 250, `MAX_STEPS_PER_FRAME` 5 | none |
| Lanes: short port 7970, full 7960, more than 150 tests picks full | `tools/ci/pc-job.ts` ports, `tools/ci/e2e-route-lanes.ts` `LANE_TEST_LIMIT` 150 | none |
| Important tier budget 4800 s | `tools/ci/e2e-nightly-set.json` `budgetSec` 4800 | none |
| hero-portrait-shot runs one of 6 slots (5 pairs plus World Tour) | `tests/e2e/hero-portrait-shot.spec.ts` PAIRS (5) plus World Tour test | none |
| sim:match flags `--team-size`, `--ai-level`, `--ruleset` | `tools/sim/run-match-agents.ts`, `run-match-tournament.ts` | none |
| `SIM_VERSION` N entries in DETERMINISM.md | historical per-version notes; current SIM_VERSION is 166 and the doc does not claim a current number. Constants such as `COMBO_STUN_CAP_TICKS` were retuned since, but each note states its own version | none |
