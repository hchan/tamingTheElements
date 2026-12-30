---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Export save says that saved replays stay behind

## Goal

Check what a player would call progress against what Export save writes and what the screen says it leaves out.

## Files

- `src/ui/screens/settings-sections.ts`
- `src/ui/screens/settings-export.dom.test.ts`
- `docs/qa-regressions/2026-12-30-export-note-omits-replays.md`

## Outcome

One gap. Saved replays are kept in their own database and are not in the export, and the "Not in the export" note did not name
them. It does now. Test: `src/ui/screens/settings-export.dom.test.ts`.

Probed with a temporary test and found to hold: the save round-trips into empty storage; truncated, newer-version, 30 MB and
non-save files are refused with a reason and change nothing; cancel changes nothing and the same file can be picked again; a
refused download says so.

Not checked: no browser run or screenshot of the longer note. While tester mode is on, an import goes to the throwaway save; only
the "progress not saved" badge says so (read, not tested, left as is).
