---
status: done
added: 2026-12-29
priority: low
sim: no
class: bug
---

# Make the hero detail screen and the hero panel say what the moves really do

The hero detail screen (`#character_<id>`, reached only by typing the address) prints the legacy ability data strings. Check them, and the same strings elsewhere, against the fights players have.

## Outcome

No menu entry, link, button or saved route leads to the screen; it is reached by address only, and was kept.

It shows garrison heroes, and garrison fights run the older rules, where Entangling Vines stops both walking and casting, so that line is right and was left alone (the Snag root, which blocks only walking, Dash, Charge and Run, is a different move).

Two things were wrong. Fade and Translucent Flame said the opponent's attacks go through you, but Ice Shock and Steal Health still hit; the detail screen, the hero panel, the lessons and the Guide's FADE card now say that shots and most strikes go through. Fireball's detail line showed the data damage, which is four times what it does up close; it now says the up-close figure and that it grows, as the hero panel does. Both come from one module, `src/ui/screens/ability-words.ts`.

Test: `src/ui/screens/ability-words.test.ts`. No screenshot was taken (no browser run).
