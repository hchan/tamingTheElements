---
status: done
priority: medium
added: 2026-12-09
---

# Archon handicap and concede: AI concede trigger

Parent: [archon-handicap-and-concede](../brainstorm/archon-handicap-and-concede.md), open slice C, trigger only.

Goal: pure `createConcedeWatch` in `src/game/app/ai-concede.ts` (not wired): true once the AI team is under 10% life while the foe is over 70% for 6000 ms in a row in the last round.
