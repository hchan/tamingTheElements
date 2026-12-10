---
status: done
added: 2026-11-27
priority: medium
---

# Opus ranking of the ~86 sim-changing ideas

- Goal: A ranked, ordered list of sim-changing ideas so one sim agent at a time works through them.
- Next step: After the nightly push, run one read-only Opus planner (effort max) over the sim ideas (grep src/core, goldens, balance); it writes ranked .scratch/sim-rank.md with golden impact and conflicts; then the single sim claim is given to one Sonnet/Opus agent at a time top-down.
- Files likely touched: Plan only: .scratch/sim-rank.md; later ideas/ moves. No code.
- Size: M
- Sim-blocked: yes
- Shared files: single sim claim in pool:check, src/core/index.ts, goldens

**Closed 2026-12-09 (owner: brainstorm list must shrink):** dropped, not needed for the Dec 31 release (release-cut plan, DROP list). Reopen by moving back to ideas/brainstorm/.
