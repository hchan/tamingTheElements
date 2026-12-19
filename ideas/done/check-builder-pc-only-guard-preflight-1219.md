---
status: done
priority: medium
added: 2026-12-19
---

# check:builder runs the repo guards before a PC-only submit

## Problem

Three branches lost a 12-minute PC gate:commit round or a merge-runner revert to whole-tree guards (spawn-timeout-guard, e2e-idea-paths, ideas-no-done-twin) that take about 1 s locally. `repoGuardTests` only fed the non-risky plan, and the ideas/ mapping lacked the idea-path guards.

## Proposed fix

ideas/ changes also select ideas-links, e2e-idea-paths, docs-idea-paths and ideas-no-done-twin (when the file exists). The risky and `--pc-only` path runs the selected guards locally before submitting; a red prints the failure and exits non-zero without submitting. Pure decision function with an injected runner.

## Test

tests/repo/check-builder.test.ts: ideas/ mapping, and preflight runs before submit and stops on a red.

## Outcome

Done 2026-12-19. repoGuardTests takes an exists filter and adds the four idea-path guards for ideas/ changes. preflightGuards (tools/ci/check-builder.ts) runs the selected guards locally on the risky and --pc-only path before the PC submit; a red prints the failure and exits non-zero without submitting. Tests in tests/repo/check-builder.test.ts.
