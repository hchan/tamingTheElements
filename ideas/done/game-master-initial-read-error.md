---
status: done
added: 2026-12-13
priority: medium
---
# Game Master: a failed first read left an empty editor that Apply JSON could use to clear the save

`readStored(store).then(...)` in `buildEditor` filled the textarea with `t ?? ''`, so a rejected or failed first read looked like an
empty save, and Apply JSON on that blank text cleared the real save (`parseEditorText('')` returns `save: null`).

Fixed in `src/ui/screens/game-master.ts`: a failed first read shows "Could not read the save." (as Reload does) and sets a
`readFailed` flag; Apply JSON on blank text refuses while the flag is set. Typing, Clear, a preset or a successful Reload resets it.
Covered by "a failed first read shows an error and Apply JSON on the empty editor does not clear the save" in
`src/ui/screens/game-master.dom.test.ts` (fails on the old code).
