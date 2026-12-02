---
status: idea
added: 2026-12-02
sim: no
size: S
---

# Builder brief: note zsh pipestatus instead of bash PIPESTATUS

## Problem

Builder briefs and reports use `${PIPESTATUS[0]}` (bash). Builders run under zsh, where that expands to nothing, so the pipe's exit code is lost and a gate exit is reported empty or as tail's exit.

## Proposed fix

In .claude/agents/wp-implementer.md (step 10 and the "Report format" exit-code rule; found with `git grep "builder:result --gate"`), add one line: under zsh use `${pipestatus[1]}` (or `set -o pipefail`, or no pipe); `${PIPESTATUS[0]}` is bash only.

## Test

tests/repo/wp-implementer-pipestatus.test.ts reads .claude/agents/wp-implementer.md and asserts it mentions both `pipestatus[1]` and `zsh`. It fails on main (no such note) and passes with the added line.
