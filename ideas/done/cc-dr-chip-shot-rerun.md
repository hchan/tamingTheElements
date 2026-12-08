---
status: done
added: 2026-12-01
---

# Rerun e2e "daze HALF then IMMUNE" for branch worktree-agent-a232ed0d49980310a

## Problem

Branch `worktree-agent-a232ed0d49980310a` (commit 6e1a767): the e2e "daze HALF then IMMUNE" never ran because the PC job was lost, so the branch is unverified.

## Proposed fix

Run the spec through the e2e router (`pnpm pc:probe` first, no Mac fallback) and merge the branch on pass; record the `e2e ran on:` line.

## Test

`corepack pnpm e2e -- <spec> -g "daze HALF then IMMUNE"` passes on the branch, and again on merged main.
