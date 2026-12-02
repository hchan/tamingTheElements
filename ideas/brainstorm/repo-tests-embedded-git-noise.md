---
status: idea
added: 2026-12-01
---

# Silence "adding embedded git repository: wt" in repo tests

sim: no | size: S

## Problem

A repo test prints "adding embedded git repository: wt" during the full repo vitest run (a `git add` of a nested repo inside the tree).

## Shape
- Find the test; use a temp dir outside the tree, or `git -c advice.addEmbeddedRepo=false`.
- Confirm the full repo project output is clean.
