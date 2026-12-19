---
status: done
added: 2026-12-18
priority: low
sim: no
size: S
---

# coord:tick-lite

## Goal
One `coord:tick-lite` command printing load, free disk, main vs origin/main, runner state, running agents and the PC gate in a few lines, with no child process that can hit ENOBUFS.

## Why
`pool:check --next` and `coord:show` fail with ENOBUFS when their child output is large; the tick then has no state. The lite command reads files and small git outputs only.

## Test
tests/repo: with large stubbed child output the command still prints every line; a failing section prints its own error line and the rest continue.

## Files
tools/ci/coord-tick-lite.ts (new), package.json script, tests/repo.
