---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# Mutation probe: e2e helpers (tools/ci/e2e-route-lanes, e2e-slowest, e2e-owed-runs, e2e-shot-names)

Method: flip one condition/boundary/constant per run, run only the module's vitest sibling. 4 modules, 24 mutations (not counting a discarded multi-file first run of lanes). New cases live in `tests/repo/e2e-helpers-mutation-probes.test.ts`.

| Module | Mutation | Before | Test added |
|---|---|---|---|
| e2e-route-lanes | `n > LIMIT` to `>=` | red | none needed |
| e2e-route-lanes | `files*repeat <= 10` to `< 10` | green (survived) | yes: 10 spec files short, 11 full |
| e2e-route-lanes | `files > 0` to `>= 0`; `Number(v) > 0` to `>= 0`; `i++` to `i += 0` in dropFlags; `n * repeat` to `n + repeat`; smoke grep `@smoke` to `@smok` | red | none needed |
| e2e-slowest | sort direction flipped; `--top` `n > 0` to `>= 0` | red | none needed |
| e2e-slowest | `Math.max(tests, 1)` to `tests` | green | yes: 0-test spec prints 6.0 |
| e2e-slowest | `total > 0` to `>= 0` | green | yes: zero-second run prints 0.0, no NaN |
| e2e-owed-runs | dedupe `seen.has` removed | red | none needed |
| e2e-owed-runs | scan dirs add `done` | green | yes: collectOwedRuns on a temp tree |
| e2e-owed-runs | `\bowed\b` to `owed` | green | yes: "unowed" is not owed |
| e2e-owed-runs | drop `.sort()` | green | no: equivalent on APFS (readdir already sorted); platform-dependent |
| e2e-shot-names | duplicate suffix start 2 to 3; Windows backslash replace broken | red | none needed |
| e2e-shot-names | `slice(0, 80)` to 81 | green | yes: 100-char name cut at 80 |
| e2e-shot-names | `startsWith('image/')` to `includes('image')` | green | yes: `text/image-notes` skipped |

All 8 added cases are red under their mutation and green on main. Note: a first run of the lanes mutations with two test files in one vitest call reported rc=0 for every mutation (even a known-killed one); rerun with the single sibling file gave correct results. Run one file per probe.
