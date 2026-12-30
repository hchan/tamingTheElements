---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Device settings and the open Settings screen follow a second tab

## Goal

Two tabs, and storage that sometimes refuses a write: a choice must show the latest one made.

## Outcome

Two faults, both fixed.

- A choice the browser refused to save in one tab hid every later choice saved in another (sound mute, volumes, game speed,
  damage numbers, playtest recording, on-screen buttons and the other page-held flags), until a reload. The held choice now
  gives way once storage holds something else. Test: `src/game/platform/device-settings-two-tabs-1230.test.ts`.
- Settings left open kept drawing its old controls after the other tab changed them, and could not set the first Size back
  (Save took it as unchanged). Test: `src/ui/screens/settings-two-tabs-1230.dom.test.ts`.

Not covered: a value that the other tab changes and then changes back is not seen as newer. Volumes and lesson marks are one
stored value each, so a newer write there also drops the part this tab could not save. On-screen buttons on the open
Settings screen are not redrawn (touch screens only; Save already keeps the other tab's). No browser run or two real tabs.
