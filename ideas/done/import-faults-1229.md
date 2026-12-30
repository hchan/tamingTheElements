---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A damaged import file, a late one, and Settings saved over another tab's import

## Goal

Find real faults in save export, import and reset as a player uses them.

## Files

- `src/game/platform/storage/export-import.ts`
- `src/ui/screens/settings.ts`
- `src/ui/screens/settings-sections.ts`
- `src/ui/screens/settings-import-faults.dom.test.ts`

## Outcome

Three faults, each failing on the old code in `src/ui/screens/settings-import-faults.dom.test.ts`.

- A file with a very long wrong value printed all of it in the error (5,000 characters in the test). Each issue is now cut short.
- A file that finished reading after the player left Settings asked "Overwrite your save?" over the next screen. It now asks and
  imports nothing.
- Save on a Settings screen opened before another tab's import wrote this screen's old Reduce motion and High contrast over the
  imported ones. Only the choices changed on this screen are written now.

No browser run. The On-screen buttons choice is still written as shown.
