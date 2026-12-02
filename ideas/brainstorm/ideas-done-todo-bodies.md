---
status: idea
added: 2026-12-02
sim: no | size: S | blocked-by: merge of branch worktree-agent-a40e64cb9253420b8
---

# About 50 done ideas still have bare TODO body lines

## Problem

About 50 files in `ideas/done` still contain bare `TODO` body lines. The new guard `tests/repo/ideas-no-todo-body.test.ts` skips `ideas/done`, so they are unchecked and look like open work in a grep.

## Proposed fix

Preferred: one sweep that strips the bare TODO lines from `ideas/done` files, then extend the guard to cover `ideas/done`. Fallback: document the exemption in `ideas/README.md` and in the guard's comment.

## Test

The extended `tests/repo/ideas-no-todo-body.test.ts` scanning all three idea folders; it fails before the sweep and passes after.
