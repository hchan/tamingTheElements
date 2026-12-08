---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool:check blocked-by path reads ideas in one cat-file batch

## Problem

After pool-check-next-slow, `pool:check --next` still ran about 45 separate `git show main:ideas/<dir>/<dep>.md` calls for the `blocked-by` checks (doneOnMain and isIdeaOnMain, three directories per dependency).

## Proposed fix

`tools/ci/pool-main-ideas.ts` `mainIdeaLookup` collects every slug named by a `blocked-by` in the brainstorm ideas and resolves all `main:ideas/{brainstorm,in-progress,done}/<slug>.md` in ONE `git cat-file --batch-check`. A slug outside the batch, or a failed batch, falls back to the old per-path `git show`. Wired into the `--next` branch of `tools/ci/pool-check.ts` only.

## Test

`tests/repo/pool-check-blocked-by-batch.test.ts`: fake git (N ideas -> 1 cat-file call, no fallback), same blocked-by output as the per-path reader, fallback paths. Measured `pool:check --next`: 6.0 s before, 4.1 s after (one run each).
