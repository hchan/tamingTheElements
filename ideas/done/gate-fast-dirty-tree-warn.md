---
status: done
added: 2026-12-01
sim: no
size: S
---

# gate:fast refuses to submit to the PC with uncommitted changes

## Problem

A builder ran `pnpm gate:fast` before committing. The PC job (raw-20261201-184938-unit-a7bd03) was submitted for main's sha 080f5b8, not the builder's change, so even a green said nothing about the branch. The PC path (`runOnPc` in tools/ci/gate-pc.ts) tests a commit sha; uncommitted edits were silently ignored.

## Proposed fix

Before any PC submit, `runOnPc` reads `git status --porcelain` (tools/ci/gate-dirty-tree.ts). Tracked edits or untracked files under `src/`, `tools/`, `tests/`, `docs/`, `.claude/` (`.scratch/` ignored) print `gate:fast: commit first — the PC tests HEAD <sha>, uncommitted changes would be ignored` and exit 90 (unused elsewhere; 9 is stale base, 91-97 are job server codes) with no submit. A non-main branch whose HEAD equals main prints a warning line only. Routing, lanes and Mac/PC choice unchanged. wp-implementer already orders commit before gates (step 6).

## Test

tests/repo/gate-pc.test.ts: dirty tree -> exit 90, no submit, the commit-first line; clean tree -> submits and returns the PC verdict, with the main-equal warning; `dirtyWatched` unit cases. The dirty case fails without the change (no `tree` dep, no exit 90).
