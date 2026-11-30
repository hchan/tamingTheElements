---
status: done
added: 2026-11-28
---

# arcade-tag picker spec red (Tab order)

`tests/e2e/arcade-tag.spec.ts:48` failed in the nightly (8057dd3) and on a router re-run (hard assertion, 1.2 s).

Cause (measured, PC short lane): the Tab order from Team is now `arcadeSize, Jump to Fight chip, Computer, 1v1, Normal, Random, roster-player`;
the spec still expected `arcadeSize, '', '', '', roster-player, ''` (written 2026-11-21). The "Jump to Fight" chip (678212b17, 2026-11-26,
picker-followups) became the first stop after Team and a further segmented group precedes the roster. The product order is intended
(chip first, options, then the roster); the hero pulldowns and the hidden partner row stay out of the Tab order.

What shipped: spec-only fix. The loop tabs 7 times and expects `['arcadeSize', '', '', '', '', '', 'roster-player']` with an updated comment.
Product unchanged. Spec before: failed each run; after: 8/8 passed on the PC (full-lane label, file run).
