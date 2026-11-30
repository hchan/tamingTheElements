---
status: done
added: 2026-11-30
---

# pool:check --claim false exit 10 from own worktree

`pool:check <slug> --claim --wait` returned exit 10 when the builder's own worktree held ideas/done/<slug>.md, or when a merge subject only mentioned the slug, so the claim never registered; `--wait` could also outlast a 120 s tool timeout.
Fix: done evidence only from main (ideas/done on main, merge subject ending `(<slug>)`); `--wait` heartbeat every 30 s, cap 90 s (exit 19). Files: tools/ci/pool-check.ts, tools/ci/pool-claim-wait.ts, tests/repo/pool-check.test.ts, tests/repo/pool-claim-wait.test.ts.
