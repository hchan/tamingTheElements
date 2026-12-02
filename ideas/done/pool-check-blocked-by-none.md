---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool-check-blocked-by-none

## Problem

pool:check --next treats a `blocked-by:` value that starts with "none" as blocked. Examples: dynamic-weather-during-match ("none for phase 1") and hero-rigs ("none (standing backlog ...)").

## Proposed fix

A `blocked-by:` value starting with "none" (case-insensitive) is not a blocker.

## Test

A fixture idea with `blocked-by: none for phase 1` is a candidate.
