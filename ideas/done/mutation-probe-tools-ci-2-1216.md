---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of six more tools/ci helpers

One condition flipped by hand per row, only the module's sibling tests run, then `git checkout -- <file>`. Modules: flag-arg, clock-step, e2e-retry, gate-docs-only, browser-slot-args, ability-usage-gates (none covered by an earlier probe). Survivors got a case in tests/repo/tools-ci-2-mutation-probes.test.ts, confirmed red with the mutation.

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| clock-step | `<= THRESHOLD` to `<` | green | boundary of exactly 2000 ms is no step |
| clock-step | `Math.round` to `Math.floor` | green | 2600 ms reports 3 s |
| clock-step | log regex `\S+` to `\S*` | green | stage-less line is not collected |
| gate-docs-only | drop `changed !== undefined` guard | green | bad cwd gives false, no throw |
| browser-slot-args | drop `j === 0 \|\|` | green | head `--` kept, later ones dropped |
| browser-slot-args | drop `--headed=` match | green | `--headed=true` refused |
| browser-slot-args | TTE_ALLOW_HEADED `=== '1'` to `!== '0'` | green | only exact 1 allows |
| ability-usage-gates | dead floor `<` to `<=` | green | exact floor passes |
| ability-usage-gates | band `>` to `>=` | green | exact band passes |
| ability-usage-gates | `toFixed(2)`/`toFixed(3)` | green | message decimals |
| flag-arg (6 mutants), e2e-retry (7), clock-step (4 more), gate-docs-only (4 more), ability-usage-gates (2 more) | various | red | |
| flag-arg | `eq > 0` to `eq >= 0` | green | none (equivalent: only the error text of a `=x` token differs) |
| clock-step | `diff < 0` to `<= 0` | green | none (equivalent: diff 0 returns earlier) |

No real bug found.
