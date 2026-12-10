---
status: done
sim: no
size: S
added: 2026-12-08
---

# Long function: helpScreen link list

`helpScreen().mount` in src/ui/screens/help.ts holds the HELP_LINKS loop with the Practice Done/Start chip logic. Extract a pure
module-level `helpLinkList(done: boolean): HTMLUListElement` (caller passes `getTutorialDone()`), DOM output identical, with dom tests.
