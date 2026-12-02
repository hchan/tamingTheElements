---
status: done
added: 2026-12-01
source: scout-c4-detect
---

# SLO stage for the red detector (detect:tick)

The red detector `pnpm detect:tick` (tools/ci/detect-tick.ts) has never run: `.git/tte-gate/detect-runs.json` does not exist and nothing calls it except package.json. Add an SLO stage "detect" whose fact is the age of the newest run in tte-gate/detect-runs.json (missing file = missed), so a silent detector breaches in `pnpm slo:check` every tick. Add the row to the docs SLO table (pinned by slo-table-pinned.test.ts).

files: tools/ci/slo.json, tools/ci/slo-logic.ts, tools/ci/slo-check.ts, docs/OPTIMISTIC-CI.md
test: tests/repo/slo-logic.test.ts cases "no detect-runs.json is a detect miss" and "a run older than 2x INTERVAL_S is a miss".
acceptance: slo:check reports stage detect at breach today and ok after one fresh detect:tick run.
