---
status: done
added: 2026-12-11
priority: low
sim: no
---

# gpu:list --newest N

`pnpm gpu:list` prints oldest first, so tonight's job is buried. Add `--newest N` (last N jobs, newest first); default output unchanged.

Done: `--newest N` in tools/gpu-queue/jobs.ts (`newestJobs`), test tests/repo/gpu-list-newest.test.ts. Documented in the jobs.ts header; .claude/rules/gpu-pc.md not edited (rules say not to).
