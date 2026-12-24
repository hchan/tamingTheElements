---
status: idea
priority: low
added: 2026-12-24
---

# coord:tick records the kill of a hung pc:gate tick

## Problem
coord:tick kills a hung `pc:gate tick` at 240 s; the kill is silent in the summary, so a hung gate looks like a quiet tick.

## Proposed fix
Add the kill (step name, 240 s) to the one-line summary.

## Test
Unit test of the coord-tick summary with a stubbed step that exceeds the limit.
