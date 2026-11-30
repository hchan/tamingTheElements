---
status: done
added: 2026-11-29
---
# No gates on the laptop until the 4060 offload lands

Owner (2026-11-29): "forget all gates PERIOD until we get the 4060 work offload there". Supersedes the cheap check on merge (owner 2026-11-28) and the builder `gate:fast` / `check:builder` runs, in the spirit of "loose gates, accept buggy main".

Goal: with `.claude/no-laptop-gates.on` present, `merge:queue` skips its post-merge cheap check (typecheck, depcruise, eslint), builders are told to skip `gate:fast` and `check:builder`, and nothing but the PC runs checks (hourly `gate:fast`, 30-min `gate:commit`, nightly full). Keep the free `git grep -nE '^(<<<<<<<|>>>>>>>) '` conflict-marker scan and the deleted-tests refusal.
Files: `tools/ci/merge-queue.ts`, `tools/ci/pool-launch.ts` (brief skeleton), `docs/OPTIMISTIC-CI.md`, `tests/repo/merge-queue*.test.ts`.
Acceptance: a test shows the cheap check is skipped with the switch on and runs with it off; deleting the file restores today's behaviour (switch off once the offload briefs have merged).
