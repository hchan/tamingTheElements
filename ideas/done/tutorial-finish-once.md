---
status: done
added: 2026-12-13
---

# Tutorial finish runs once

After every lesson was done, each later hit/patch/heal event ran `refresh()`, which called `finish()` again: the done flag or hero chip was
rewritten per event and `overlay.showDone` pulled focus back to Skip. Now `mountTutorial` saves once (`saved` flag) and shows the done card
once per overlay (`cardOn`), so a battle restart still shows it on the fresh overlay. Test: `tutorial.dom.test.ts` (3 calls before, 1 now).
