---
status: done
priority: low
added: 2026-12-23
---

# e2e router: result fetch failure turns a green PC run into exit 2

## Problem

PC job raw-20261223-211908-short-6bba52 (`e2e:flake`, 100 tests) passed but ended `-> exit 2` with "no JSON report produced (ENOENT ...)". Not a fetch failure: the log shows the wrapper `tools/ci/e2e-flake.ts` itself running on the PC. It pointed the Playwright JSON reporter at its own file with `PLAYWRIGHT_JSON_OUTPUT_NAME`, but the PC job exports `PLAYWRIGHT_JSON_OUTPUT_FILE=$OUT/results.json`, and Playwright gives `_OUTPUT_FILE` precedence over `_OUTPUT_NAME` (node_modules/playwright/lib/runner/index.js, resolveReporterOutputFile). The report went to results.json, the wrapper read a missing file and fell back to list-reporter stdout. (The "WARN pc-job: result fetch exit 1" line is the harmless final `[ -e path ]` of the in-job copy block.)

## Proposed fix

`reportEnv` in tools/ci/e2e-flake.ts sets both `PLAYWRIGHT_JSON_OUTPUT_FILE` and `_NAME` to the wrapper's own path.

## Test

tests/repo/e2e-flake-args.test.ts "e2e-flake reportEnv".

## Outcome

Fixed by `reportEnv` in tools/ci/e2e-flake.ts; test tests/repo/e2e-flake-args.test.ts (reportEnv).
