---
status: idea
added: 2026-12-07
sim: no
size: S
---

# slo:check: print its own exit code as the last line

## Problem

`pnpm slo:check` exits 0/30/31/32, but piping it through tail hides the code in zsh.

## Proposed fix

Print the exit code as the last output line, e.g. `slo-check exit 31`.

## Test

Output test asserting the last line matches the exit code for ok, warn, breach and escalate.
