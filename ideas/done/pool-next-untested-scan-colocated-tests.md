---
status: done
added: 2026-11-30
size: S
---

# pool:check --next untested scan: co-located tests and re-exports

Goal: the untested-modules scan wrongly flags modules that have co-located *.test.ts or *.dom.test.ts files, or that are re-exported (seen: online-quick-rematch, e2e-route-args).
Files: the untested-modules scan in tools/ci/pool-check.ts (or its helper; `git grep -n untested tools/ci`) and its test. Related: pool-next-untested-false-positives.
Fix: look for co-located test files and treat re-exported modules as covered.
Test: fixture tree with a co-located test and a re-export, both expected not flagged; fails before.
Acceptance: the scan no longer lists online-quick-rematch or e2e-route-args.
