---
status: idea
priority: low
added: 2026-12-24
---

# pool:check --next suggests measure slices

## Problem

pool:check --next lists a parent blocked by a measure (code 20) but does not suggest a measure slice slug.

## Proposed fix

Suggest the slug `<parent>-measure-<date>` next to the blocked parent.

## Test

pool-check test: a parent blocked with code 20 prints the suggested measure slug.
