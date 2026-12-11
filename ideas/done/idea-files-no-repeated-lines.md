---
status: done
added: 2026-12-02
sim: no
size: S
---
# Guard: idea files must not repeat a long line

## Problem
Union merges of idea files (see ideas/brainstorm/ideas-union-repeats-edited-lines.md) can duplicate edited lines; one file reached 50 copies. Nothing catches a file that repeats a long line.

## Proposed fix
A tests/repo guard only (no merge-queue edits): flag any ideas/**/*.md that repeats a trimmed line longer than 60 chars 3+ times (table rows and fenced code ignored).

## Test
tests/repo/ideas-no-repeated-lines.test.ts: pure findRepeats(text) fixture (3 copies flagged, 2 not), plus a scan of all idea files expecting no offenders.
