---
status: done
added: 2026-12-01
sim: no
size: S
---

# Fresh agent worktrees run base:check and pool:check without node_modules

## Problem

Builders in fresh agent worktrees ran `base:check --fix` and `pool:check --claim` with no `node_modules` (`sh: tsx: command not found`)
and carried on; the base:check failure went unnoticed, so the base sha was never verified. (`wp-implementer-base-check-at-start`
made base:check the first step, but it assumes deps exist.)

## Proposed fix

`base:check` (the package script wrapper) checks for `node_modules/.bin/tsx` and either runs `corepack pnpm install --frozen-lockfile`
first or exits non-zero with a clear message ("node_modules missing: run corepack pnpm install --frozen-lockfile"). Also state the
install-first order in `.claude/agents/wp-implementer.md`.

## Test

A repo test runs the wrapper in a fixture dir without `node_modules` and expects a non-zero exit with the message (or an install call); it fails today because the shell prints `tsx: command not found` and the agent continues. A second assertion pins the install-first wording in the agent file.
