---
status: done
priority: low
added: 2026-12-12
---

# Audit ideas whose slug appears in merge subjects

## Problem

A matcher flagged 14 ideas because their slug appears in a merge subject on main. Most are false positives (a slice merged under the parent's slug, or the idea was only filed).

## Proposed fix

Read each idea and its `git log --grep` and close only where every slice is met on main.

## Test

tests/repo ideas queue, links, folders and no-done-twin tests.

## Result (2026-12-12 audit)

All 14 were NOT done; none moved. Each keeps a current Remaining or OPEN line (ember-moth-visibility got one). archon-terrain-rules, mvc-training-mode-assists and rearch-lease-system were also reported as built on unmerged branches by pool:check, so they were read-only here. Done: this audit.
