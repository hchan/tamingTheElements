---
status: done
added: 2026-12-15
priority: medium
sim: no
---
# pool:check held-done false positives

`pnpm pool:check --next` listed hero-silhouette-proportions (branch commit duplicates main's 7bf8bbd34, same subject) and mvc-training-mode-assists (branch holds only a 187-file idea sweep; main reopened the idea) as "done on unmerged branch". `branchIsFalseDone` in tools/ci/pool-done.ts must ignore (a) a branch whose commit subjects all already exist on main and (b) a bulk ideas sweep (many other idea files touched, even with a few non-ideas files) while the idea is open in ideas/brainstorm on main.
