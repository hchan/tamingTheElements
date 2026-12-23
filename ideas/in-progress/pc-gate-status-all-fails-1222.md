---
status: in-progress
priority: medium
added: 2026-12-22
---

# pc:gate status: list every failing vitest test

Goal: `pc:gate status` printed only the first failing vitest line (truncated). Print one line per failing test as
`FAIL <file>:<line> > <test name>` (ANSI stripped, name up to 160 chars, at most 20 lines then `+N more`).
Code: tools/ci/pc-gate-failure.ts.
