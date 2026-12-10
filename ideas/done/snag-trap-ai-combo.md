---
status: done
added: 2026-11-12
priority: medium
---
# AI combo: Snag into its own trap

Idea: the AI never plans a trap hit during a Snag root; lay a trap under a rooted foe or throw Snag when a trap is armed. Source: [snag-trap-and-team-modes-findings.md](snag-trap-and-team-modes-findings.md).

## Measured (snag-trap-teams.mts snag 24, 1584 matches)

| Variant | Snag-then-trap-hit share of roots |
|---|---|
| Baseline | 1.0% |
| Normal AI may plant on a rooted foe (arcade-ai-trap.ts trapReason) | 1.7% |
| Plus ARCADE_AI_TRAP_ROOT_PX 200 -> 140 | 1.65% |

The goal of a few percent was not reached. A bigger gain needs the trap armed before the throw, a larger AI change. Diff was kept outside the repo.

Closed 2026-12-10: attempted, balance band missed, not shipped (post-release if reopened)
