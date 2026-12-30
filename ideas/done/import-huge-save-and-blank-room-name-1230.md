---
status: done
priority: low
added: 2026-12-30
class: bug
---

# A huge file at Import save, and a room name that draws nothing

## Outcome

- Import save read and parsed a file of any size (Replays already refuse one over 32 MB). Over 4 MB it is now refused unread.
  Test: `src/ui/screens/settings-import-size.dom.test.ts`.
- A changed client could host a room whose name was only direction marks, filler letters or blank Braille: a nameless row and
  a button called "Join ". It now reads "Unnamed player". Test: `src/game/app/online-lobby-blank-name.dom.test.ts`.
