---
status: done
added: 2026-11-27
---

# QA r118 N3: Tour controls still say "Strike"

From qa-r118-findings (low). The Tour pre-fight card was partly fixed on 2026-11-21 (hero ability names), but the controls row still reads `action: 'Strike'` for keys 1 and 2 (`src/game/app/tour-controls.ts:57`). The action bar says Blast/Flame, Help says Attack/Second attack. Pick one vocabulary, then update `tour-controls.test.ts` (it pins `Strike` at line 58).

Also still open from r118 N3: the card lists "C Snag" for a team where only some heroes have Snag (`tour-1.png`). Show Snag only when the lead has it.

Shipped: desktop row already used hero ability names and Snag only for lead/teammate; the touch row's `Strike` is now `Attack` (Help vocabulary), test updated.

Shipped: desktop row already used hero ability names and Snag only for lead/teammate; the touch row Strike chip is now Attack (Help vocabulary), test updated.
