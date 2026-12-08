---
status: done
added: 2026-12-02
---

# Fix tests/repo reds on main (repo-reds-0805-a)

## Problem
Several tests/repo files reported red: reduce-motion-source-guard, tools-ci-headers, test-tiers, docs-ideas-links (in-progress folder), no-dom-imports-in-tests.

## Proposed fix
Run each alone on main, fix real causes (stale allowlists, headers, tiers, folder tracking).

## Test
Each of the five files green when run alone.
