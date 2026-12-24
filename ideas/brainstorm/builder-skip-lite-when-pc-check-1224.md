---
status: idea
priority: medium
added: 2026-12-24
---

# Skip gate:builder-lite when the PC check runs

## Problem

Builders run gate:builder-lite locally and wait about 30 min for a Mac cpu-slot even though check:builder --pc-only runs the same checks on the PC.

## Proposed fix

Skip the lite gate when the PC check runs.

## Test

A repo test (or tool unit test) shows the builder flow does not start gate:builder-lite when check:builder --pc-only is used.
