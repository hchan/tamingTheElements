---
status: idea
added: 2026-11-27
---

# Always 5 agents: optimistic CI, PC gate, red-main fixer

Owner 2026-11-27: accept a buggy local main, keep 5 builders running, run the gate on the PC every 30 minutes and auto-fix reds.
Docs: [docs/OPTIMISTIC-CI.md](../../docs/OPTIMISTIC-CI.md). Rules: `.claude/rules/coordinator-loop.md`.

Status (2026-11-27): S1-S19 built and merged or in review; S20 (docs, rules, routes) done. Nothing is scheduled or enabled: no launchd job, no
`.claude/*.on` file. Open: `pool:check --next/--report` and `pool:log`, a live `pc:gate` run, S11 canary (blocked on PC setup), then switch
on one per day: metrics, pc-gate, optimistic-merge, agent-pool, red-main. Roll back the newest switch if nights pushed fall under 5 of 7.

Status: S1-S20 built; nothing enabled yet, rollout switches pending (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27
