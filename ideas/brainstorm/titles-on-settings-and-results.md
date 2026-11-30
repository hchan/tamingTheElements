---
status: idea
added: 2026-11-29
---

# Titles on Settings and World Tour results

Show the earned title (src/ui/screens/titles.ts) on the Settings screen and the World Tour results screen, and award titles for ladder rank and tour clears. Tour clears need a new stat (persisted counter), so check the save schema before building. UI only apart from the stat; no src/core change.

## Progress (2026-11-29)

Done: Settings shows `Title: <name>` from `titleForChapter(save.chapter)` (`src/ui/screens/settings-title.ts`, hooked in `settings.ts`; dom test `settings-title.dom.test.ts`). No save-schema change.

Remaining: World Tour results screen title, ladder-rank titles, and the tour-clear persisted counter (needs a save-schema check).

Objectives screen: already shows `Title: <name>` (`#playerTitle`, `titleForChapter`) since wow-rewards-and-titles, covered by `objectives.dom.test.ts`; no code change needed (checked 2026-11-29).
