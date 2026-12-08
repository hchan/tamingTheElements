---
status: done
added: 2026-11-27
---

# Merge backlog: CI tool branches (size-check, e2e-slowest, deploy-pages, quiet-agents)

Finished unmerged branches (chunk 06). None touches src/core, goldens or shared UI files; all are tools/ci + tests/repo (+ idea-file moves).

| Branch | Commits | Chain | What | Dup | Next |
|---|---|---|---|---|---|
| wt-idea-ship3 | aaccfdc8, 10ff7496 | unqueued | size:check fails on stale dist; marks size-check-stale-dist done | yes, overlaps wt-idea-tools16 (same tools/ci/size-check.ts + test) | drop: duplicate (keep tools16, or keep ship3 if the owner wants fail instead of warn) |
| wt-idea-tools16 | 8ad643bc | queued | size:check warns when dist/ is older than src/ | yes, overlaps ship3 | merge via merge:queue |
| wt-idea-ship5 | cd984874 | unqueued | e2e-slowest per-spec timing table; e2e-robustness to done | no | merge via merge:queue |
| wt-idea-ship6 | 2ca6805e | unqueued | deploy:pages always rebuilds dist-pages locally; DEPLOYMENT.md; idea to done | no | merge via merge:queue |
| wt-idea-tests9 | 5b6c2f87 | queued | tools/ci/quiet-agents.ts, quiet-agent check in one call | no | merge via merge:queue |

Notes: ship3 and tools16 conflict on size-check.ts; merge only one. Remaining real merges: 4 (3 if ship3 is dropped as planned).

Progress (2026-11-28): not yet merged, still ahead of main: wt-idea-ship3(2) wt-idea-tests9(1) wt-idea-tools16(1).

Evidence (2026-11-30): all on main: size-check warn aa7ec6aa6 (+ closeout 744fdec6b), e2e-slowest cd9848740, deploy:pages 2ca6805e6, quiet-agents 3025445f7 (tools/dev/quiet-agents.ts); ship3 dropped as duplicate.
