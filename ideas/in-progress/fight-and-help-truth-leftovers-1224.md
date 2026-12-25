---
status: in-progress
added: 2026-12-24
priority: medium
size: S
sim: no
class: bug
---
# Fight hints and Help say only what is true: the leftovers

Found by earlier checks and left. UI and render layer only, no sim change. Each fix has a test seen failing first.

1. The Snag hint in the fight HUD shows against Eternal Void, which can never be snagged.
2. "Super ready." is spoken only at a full meter, though one bar pays for a Super.
3. In a two-player fight a quick round end leaves the key list over the result card, and Player 2's action bar covers part of
   the match card.
4. Help omits that two-player takes Player 1 keys; the Online line does not mention Find an opponent.
5. The Wiki's Back goes to the main menu when opened from Help.
6. The tutorial-lesson2-charge-key-copy note is out of date.
