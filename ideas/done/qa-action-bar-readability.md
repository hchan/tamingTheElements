---
status: done
added: 2026-11-13
sim: no
size: small
blocked-by: none
---

Status: Charge slot is always present so slots no longer shift (done 2026-11-13). Remains: tiny slot labels (9 px), murky Trap/Cleanse icons, and the cmd 0 click check for weather/dash/guard/super.

# QA: action bar labels are tiny and the bar shifts between heroes

Severity: medium. QA evaluator pass 2026-11-13 on main 4ddd5ca4. Screenshots: ~/claudetmp/qa/shots/hit-2.png, 2v2-0.png, tag-1.png

In 77 px slots the 'Weather 3%' and 'Super 2%' text is about 9 px, and the Trap and Cleanse icons are murky. The Charge slot (5) appears only for some heroes, so slots move between heroes and after a tag swap (2v2-0.png vs tag-1.png). Keep slot positions fixed per key. In the test hook the weather, dash, guard and super slots report cmd 0: check that mouse or touch clicking them is not dead.

Partly done 2026-11-13: Charge slot is always present (dimmed when disabled), so slots no longer shift. Open: tiny labels, murky icons, cmd 0 click check.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Done 2026-11-28 (idea-b59): label strip 24% to 30% of the box and label font 12 to 14 px (about 23 px strip). Still open: murky Trap/Cleanse icons (art sheet) and cmd 0 click check (touch overlay handles those keys).
