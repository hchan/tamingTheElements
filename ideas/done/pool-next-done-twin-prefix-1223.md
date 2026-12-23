---
status: done
added: 2026-12-23
sim: no
size: S
priority: high
class: bug
---
# pool:check --next hides open parent ideas behind a done slice

`hasDoneTwin` matched slug prefixes in both directions, so a done `signature-slot3-echo-dark` hid the open parent `signature-slot3-echo` (likewise `-rokcore`, `-treenoc`, `archon-adept-minion-foundation`, `combo-anchor-polish-owner-playtest`), which have open Remaining sections.

Goal: only an exact slug, or a done slug that is a prefix of the idea (3+ segments), counts as a done twin; a done slice never hides its parent.

## Outcome

Fixed in `hasDoneTwin` and `doneTwinOf`: a done slug counts only when it equals the idea slug or is a 3+ segment whole-segment prefix of it. Test: tests/repo/pool-next-done-slice-parent.test.ts (fails on old main). Remaining: a done parent still hides a distinct longer open idea (`combo-anchor-polish-owner-playtest`), pinned by the existing `verify-arcade-pan-scrollx-minus-320` rule.
