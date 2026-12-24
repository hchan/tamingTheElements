---
status: idea
priority: low
added: 2026-12-24
---

# Batch adjacent docs-only merge-queue rows

## Problem

Each docs/ideas-only merge runs the whole repo test scan on main.

## Proposed fix

Batch adjacent docs-only rows into one scan.

## Test

merge-queue test: two adjacent docs-only rows trigger one repo scan.
