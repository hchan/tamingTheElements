---
status: done
added: 2026-12-15
priority: medium
---

# e2e:flake on the PC: "no JSON report produced" (exit 2) after Playwright passed

Observed: `pnpm e2e:flake --repeat 2 -- tests/e2e/a11y-trap.spec.ts` routed to the PC as raw job raw-20261216-002537-short-77b4f8 (sha 23dfb16): Playwright reported 2 passed, then the flake wrapper exited 2.

## Findings (not determinable, about 20 tool calls)
- The builder worktree that held the logs (agent-a92156b61296105fc) and the job dir under .scratch/remote-e2e are gone, so the failing output could not be read.
- Code path: the router builds the PC command `tsx tools/ci/e2e-flake.ts --summary-json .scratch/pc-flake-summary.json` (tools/ci/e2e-route-remote.ts `buildSpec`). The wrapper (tools/ci/e2e-flake.ts) runs playwright with `--reporter=json`, `PLAYWRIGHT_JSON_OUTPUT_NAME=<TTE_RESULTS or .scratch/e2e-flake>/e2e-flake-<ms>.json`, and `loadReport` reads that file, else `extractJson(stdout)`. Exit 2 with "no JSON report produced" means both failed.
- Candidate causes to check on the next occurrence (keep the job's output.log): (1) the JSON file missing because the PC job sets TTE_RESULTS to a dir that is not writable or is cleaned; (2) `extractJson` takes everything from the first line that is a lone `{`, so a spec's console.log of a pretty-printed object, or trailing text after the JSON (list/html reporter summary lines such as "2 passed"), makes `JSON.parse` fail; a robust parse would slice to the matching closing brace; (3) a reused (deduped) job whose out/ has no pc-flake-summary.json fetched.
- Cheap hardening to try: make `extractJson` return the last top-level `{...}` block ending in a lone `}` line, and have `noReportLine` print the first 200 chars of stdout; add a tests/repo case in e2e-flake-extract-json.test.ts for trailing text.

## Resolution (2026-12-15)
The original cause was never observed (the logs were gone). Fix is hardening plus diagnostics: `extractJson` now slices to the matching closing brace (strings respected) so trailing text cannot break parsing, and `noReportLine` carries the first 200 chars of stdout.
