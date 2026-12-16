---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Brainstorm stale idea audit (2026-12-16)

Audited the 40 oldest-`added:` files in ideas/brainstorm (2026-11-12 through 2026-12-15) against git log since 2026-11-10, ideas/done and the files they name.

Moved to done: none. Count before: 50, after: 50 brainstorm files (51 including this one never filed there).

Why none: every file either states a concrete Remaining item (go-live flag flip with SIM_VERSION bump and golden re-record, owner decision, art-session or art-director approval, unmeasured balance) or is blocked on the owner. Examples checked:
- archon-freeze-heal-remove: slice C done (ideas/done/support-bench-heal.md) but slice B go-live open.
- signature-slot3-* (five files): dark sim and painters landed (e.g. c559a4fe6, ca82d5158); flags still false.
- mvc-snapback, mvc-variable-counter, mvc-assists-and-tag: dark slices only (ideas/done/snapback-forced-swap-dark.md).
- treenoc-sheet-ground-shadow-rebake, wispera-echo-sprite-matte-halo: no sheet or matte commit since filing.
- board-menu-placement-owner, board-concede-end-reason, lavax-clash-immune-shot: owner-gated.

No README folder exists for dropped ideas (only brainstorm, in-progress, done, epics), so no obsolete file was moved.
