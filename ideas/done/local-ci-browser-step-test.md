---
status: done
added: 2026-12-02
---

# Pin browserStep in tools/ci/local-ci.ts

## Problem

`browserStep(engine)` in `tools/ci/local-ci.ts` builds the `test:browser (<engine>)` step that `ci:local` spawns for the cross-engine determinism run. No test references it, so a changed command, a lost `--browser.name` flag, or a step that forces the Mac (`TTE_ALLOW_MAC_E2E`, `TTE_E2E_LOCAL`, `--local`, `e2e:local`) would pass the gate unnoticed.

## Proposed fix

No source change. Add `tests/repo/local-ci-browser-step.test.ts` that calls `browserStep` for each engine in `ENGINES` and for an arbitrary string, and pins the name, the args, the use of the `test:browser` script (which goes through `browser-slot.ts`) and the absence of any Mac-forcing token. It also checks `planSteps` uses it only for launchable engines.

## Test

`corepack pnpm exec vitest run tests/repo/local-ci-browser-step.test.ts`; mutate the args in `browserStep`, a case must fail. No browser is launched: the test only inspects the step description.
