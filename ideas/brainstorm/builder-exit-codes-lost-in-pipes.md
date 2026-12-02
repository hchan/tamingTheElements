---
status: idea
added: 2026-12-02
sim: no
size: S
---

# Record builder check exit codes without pipes

## Problem

Builders repeatedly lose the exit codes of typecheck and depcruise by piping through `tail` (`PIPESTATUS` is empty in the tool shell), so reports carry tail's exit code or none. The gate result then cannot be trusted.

## Proposed fix

Add a wrapper `corepack pnpm -s check:quick` that runs typecheck, depcruise and eslint of changed files without a pipe, writes each exit to `.scratch/<wp>/exit-<step>.txt` and prints one summary line. Add brief wording telling builders to use it instead of piping.

## Test

Repo test (tests/repo/check-quick.test.ts) runs the wrapper logic with stub commands: a failing step gives a non-zero overall exit and its exit file holds the real code, not tail's.
