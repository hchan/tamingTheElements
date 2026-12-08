---
status: done
added: 2026-11-29
sim: no
size: S
---

# pool:check --next: narrow the bare word `art` that tags `[art]`

Follow-up split from pool-next-honour-sim-no (done). `classifyIdea()` in `tools/ci/pool-check-next.ts` still tags `[art]` on the bare word `art`. Narrow it (for example only `art:` front matter or `sprites`), with a test in `tests/repo/pool-check.test.ts`.
