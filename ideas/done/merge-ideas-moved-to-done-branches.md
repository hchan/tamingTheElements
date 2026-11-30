---
status: done
added: 2026-11-27
---

# Merge: idea-file moves to done (docs only)

Docs-only moves under ideas/. No src/core, goldens or shared files (ship2 also edits ideas/epics/art-and-presentation.md).

- wt-idea-ship14 (08f81ae5): qa-stat-mismatch to done. Unqueued.
- wt-idea-ship19 (9917cce9): qa-stat-mismatch to done. Duplicate: yes (of ship14; ship19 has the fuller note).
- wt-idea-ship18 (cbc6440f, 0b3232b5): mvc-match-end-rules to done; two identical commits. Unqueued. Duplicate: commits duplicate each other.
- wt-idea-ship2 (3f597b28): rig-gen-shared-palette to done plus epic link update. Unqueued. Duplicate: no.

Next step: merge via merge:queue ship19 (or ship14, not both), ship18, ship2. Drop: ship14 (duplicate of ship19).

Shipped: ship19/ship2 moves were already on main (kept main notes), ship18 has 0 commits ahead, ship14 dropped; fixed tour-tile-name-size-flaky folder (in-progress to brainstorm) so ideas-queue passes.
