---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---
# coord:show: mark merged rc notes

`pnpm coord:show` printed ready.md notes ("rc 8 base is more than 100 commits behind main; ... requeue branch <b>") even when <b> was already an ancestor of main. `tools/ci/coord-ready-notes.ts` (`markMergedNotes`, injectable ancestor check) appends `(already merged)` to such notes; unknown branches keep the note. Test: `tests/repo/coord-ready-notes.test.ts`.

Closed 2026-12-19: shipped in dcfd7df0d
