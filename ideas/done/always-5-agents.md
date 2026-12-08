---
status: done
added: 2026-11-27
sim: no (tools/ci, .claude) | size: small | blocked-by: S11 canary PC setup
---

# Always 5 agents: optimistic CI, PC gate, red-main fixer

Owner 2026-11-27: accept a buggy local main, keep 5 builders running, run the gate on the PC every 30 minutes and auto-fix reds.
Docs: [docs/OPTIMISTIC-CI.md](../../docs/OPTIMISTIC-CI.md). Rules: `.claude/rules/coordinator-loop.md`.

Status (2026-11-27): S1-S19 built and merged or in review; S20 (docs, rules, routes) done. Nothing is scheduled or enabled: no launchd job, no
`.claude/*.on` file. Open: `pool:check --next/--report` and `pool:log`, a live `pc:gate` run, S11 canary (blocked on PC setup), then switch
on one per day: metrics, pc-gate, optimistic-merge, agent-pool, red-main. Roll back the newest switch if nights pushed fall under 5 of 7.

Status: S1-S20 built; nothing enabled yet, rollout switches pending (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

What shipped: the always-N pool is built (S1-S20: pool:check claims, optimistic merge, PC gate S11, red-main fixer S19, metrics, docs/OPTIMISTIC-CI.md) and the builder count is now 10 per .claude/rules/coordinator-loop.md (owner 2026-11-28). Still open, owner-led rollout, not in this commit: the S11 canary (blocked on PC setup), a live pc:gate run, and the per-day switch-ons (.claude/agent-pool.on exists; check the other .on files before assuming any are enabled).
