---
status: done
added: 2026-11-29
---

# pnpm e2e:flake exits 1 under the PC router even when all pass

Goal: the PC-side stdout carries list-reporter lines ahead of the JSON, so "no JSON report produced" and no pass table. Make the flake runner read the JSON report file (or force the json reporter) and print the pass/total table.
Files: tools/ci (e2e flake runner and router). Test that fails without the change.
Acceptance: a passing PC flake run exits 0 and prints the table.
