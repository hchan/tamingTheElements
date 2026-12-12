---
status: done
priority: medium
added: 2026-12-12
---

# pool:check --next: skip untested tools already covered or done

## Problem

`pool:check --next` printed `untested tools/sim/tour-opening-damage.ts [small]` although `ideas/done/untested-tour-opening-damage.md`
exists and `tests/repo/tour-opening-damage*.test.ts` import its sibling `tour-opening-damage-summarize`. A builder was launched for nothing.

## Fix

- `untestedToolFiles` (tools/ci/pool-untested.ts) counts a tool as covered when a test imports a sibling `<name>-...` module.
- `untestedModules(files, skipSlugs)` drops a module whose slug `untested-<basename>` is in `skipSlugs`; `untestedSkipSlugs(top, claimSlugs)`
  collects them from `ideas/done`, `ideas/brainstorm` and live claims; `pool-check.ts` passes them.
- `tools/qa/playthrough.ts` stays listed: no test or idea covers it (another builder owns its test).

## Test

`tests/repo/pool-untested.test.ts`: tour-opening-damage fixture for the sibling rule and for the idea/claim skip.
