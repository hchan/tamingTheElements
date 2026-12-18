---
status: done
added: 2026-12-17
priority: medium
sim: no
---

# mq-add guard: run via corepack pnpm exec tsx, fail loudly, refuse stray base commits

## Goal
The owner-local wrapper `~/claudetmp/mq-add.sh` (outside the repo) runs `tools/ci/mq-add-guard.ts` through bare `tsx`, which is not on PATH: it prints `Command "tsx" not found` and the guard silently does nothing. Move the wrapper logic into the repo (`tools/ci/mq-add.sh` and the doc that names it) so it calls `corepack pnpm exec tsx`, exits non-zero with a clear message when the guard cannot run (missing runner, missing file, crash), and also refuses a branch carrying commits that are not in main (stray base commits).

## Why
A guard that fails open gives false safety: branches with stray base commits were enqueued and nobody saw the guard never ran. Same failure class as `slo-missing-tsx-fails-open`.

## Test
In tests/repo: run the script with a PATH lacking tsx and assert a loud non-zero exit; run the guard on a temp repo branch with an extra non-main commit and assert refusal; a clean branch passes.

## Files
tools/ci/mq-add-guard.ts (new; it does not exist in the repo yet, or put the logic in tools/ci/mq-add.ts), tools/ci/mq-add.sh, tests/repo/mq-add-guard.test.ts, the doc line that names the wrapper.
