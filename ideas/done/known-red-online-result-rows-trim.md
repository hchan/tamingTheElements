---
status: done
added: 2026-11-28
---

# Trim the 8 online-result rows from known-red.json

## Goal
Re-run `tests/e2e/online-result.spec.ts` through the e2e router on main. If green, remove its 8 rows from `tools/ci/known-red.json`. Verify per the fix-means-verified-on-main rule, with repeat runs.

## Why
Stale known-red rows hide real regressions and inflate the red list.

## Size
Small (one run, one JSON edit).

## Sim-blocked
no

## Shared files
`tools/ci/known-red.json` (shared; one agent at a time).

Shipped: 0097d66d7 Merge Merge Trim online-result known-red rows (known-red-online-result-rows-trim)
