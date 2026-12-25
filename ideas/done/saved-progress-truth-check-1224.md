---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# Saved progress truth check: nothing is lost, and failures are told plainly

A player never loses saved progress, and is told plainly when something could not be saved or read. List every store, check each
failure case (reload right after a write, tab closed mid-run, second tab, old data, damaged data, blocked or full storage,
unknown hero/arena id), record the table here before changing code, then fix the real defects.

## Inventory and failure cases (written before any code change)

Marks: **T** proven by an existing test, **N** proven by a new test, **R** read from code only. No store holds an arena id; arenas
come from a seed, a date or an in-memory pick.

### What is stored

| # | What | Where, module | Written | Version | Read |
|---|------|---------------|---------|---------|------|
| 1 | Real save: garrison, chapter, objectives, size and accessibility, key bindings, Ladder rating, Tour clears | IndexedDB `tte` (`saves`, 5 `backups`), mirrored to localStorage `Taming the Elements`; `platform/storage/*` | New game, match result, objectives advance, settings Save, rebind, online ranked result, Tour win, import | `schemaVersion` 2, migrates v0 and v1 | store.load (IDB); start-up reads the mirror for size, accessibility, keys |
| 2 | Key change still being written | localStorage `tte.pendingKeyBindings`; `pending-bindings.ts` | before the async write | none | next start |
| 3 | World Tour run | localStorage `tte.tour.v1`; `tour-store.ts`, `tour-model.ts` | every stage transition | `v` 2, reads 1 | tour mount |
| 4 | Tour bonus medals | `tte.tour.bonus.v1`; `bonus-stage-store.ts` | bonus stage end | key only | result card |
| 5 | Board game | `tte.board.v1`; `board-run.ts`, `board-save.ts` | each move, before a fight | `v` 1 | Board open, Versus toggle |
| 6 | Daily best, Survival best, Ladder rung | `tte.dailyChallengeBest`, `tte.survivalBest`, `tte.climb`; `platform/*-record.ts`, `survival-best.ts` | each fight or round | key or season only | Challenges card |
| 7 | Tutorial and hero lessons done | `tte.tutorialDone`, `tte.heroLessonsDone` | lesson end | none | Help, lessons |
| 8 | Prefs: volumes, mute, speed, damage numbers, pad map, record playtests, hints, touch layout | `tte.*` and `Taming the Elements.muted`; `platform/*-setting.ts`, `input/pad-bindings.ts` | on change | none | on use |
| 9 | Replays (only with Record playtests on) | IndexedDB `tte-replays`, last 5; `replay-store.ts` | match end | replay header sim version | replay viewer, Training ghost |
| 10 | Online: guest token, rest timer, name, chat prefs, chat reports | `tte.online.*`, `tte.displayName`, `tte.chat*` | online play | key only | online screens |
| 11 | Splash rotation counters | sessionStorage `tte.*Splash` | screen mount | none | screen mount |
| 12 | Tester mode, Training and Versus setup | memory only (reload resets) | not stored | n/a | n/a |

### Failure cases, as found on the base commit

| # | Reload right after the write | Tab closed mid-run | Second tab writes it | Older version | Damaged or partly missing | Blocked or full | Unknown hero id |
|---|---|---|---|---|---|---|---|
| 1 | IDB write is one transaction: old or new, never half (R). Keys covered by row 2 | Only the match in play is lost (R) | Warns "changed in another tab" (T) | Migrated, v0 kept raw; a newer save is refused, not overwritten (T) | Newest good backup restored and said (T). A non-object record reads as empty (R) | Load and save screens say so (T). Full localStorage leaves a stale mirror, so start-up can apply old size or keys (R) | Whole save rejected, backups tried, never overwritten; core rule (T, R) |
| 2 | Finished at next start (T) | n/a | Last note wins (R) | n/a | Ignored (R) | Change applies this session, screen says so (T) | n/a |
| 3 | Synchronous (R) | Resume card at the same stage (T) | **Defect D4**: a stale tab silently overwrites; now warned (N) | v1 read (T) | **Defect D3**: ignored silently (T), now said (N); next pick overwrites (N) | **Defect D2**: result ignored; now said (N) | As damaged: D3 (T, N) |
| 4 | Synchronous (R) | Medal is given at the stage end only (R) | Read, add, write (R) | n/a | Zeros (T) | Card says not saved (T) | n/a |
| 5 | Synchronous (R) | Resumed at the last move (T) | Last write wins, no warning (R) | only v1 exists (R) | **Defect D3**: new game; now said (T, N) | **Defect D2**: now said (N) | As damaged: D3 (T, R) |
| 6 | Synchronous (R) | Survival streak stored after each round; Daily and Ladder count at the end of the fight (R) | Read, compare, write (R) | n/a | Bad entries dropped, defaults (T) | Daily and Survival say not saved (T); Ladder rung kept for the page only (T) | n/a |
| 7 | Synchronous (R) | Marked at the end only (R) | Read, add, write (R) | n/a | Treated as not done (T) | Silent; the lesson is offered again (T) | Unknown ids kept and unused (R) |
| 8 | Synchronous (R) | n/a | Last write wins (R) | n/a | Defaults (T) | Silent, applies for the session; start-up crash was **defect D1** (N) | n/a |
| 9 | Async; a reload at once can drop it (R) | Match not finished, no replay (R) | Appends (R) | Refused with a reason on open (T) | Refused with a reason on open (T) | **Defect D5**: only a console warning; now said (N) | Refused on open (R) |
| 10 | Synchronous (R) | n/a | Last write wins (R) | n/a | Defaults (T, R) | Name says whether it saved (R) | n/a |
| 11, 12 | n/a | Gone by design | n/a | n/a | Defaults (R) | Guarded (R) | n/a |

### Defects to fix

- **D1** Blocked storage: `audio/sfx.ts` reads `typeof localStorage`, which throws when the getter throws. Start-up stops after the
  menu mounts, and every sound request in a fight throws.
- **D2** World Tour and Board runs (and the Tour clear counter) can fail to save with nothing said.
- **D3** An unreadable World Tour or Board run is replaced with nothing said.
- **D4** A second tab silently overwrites the World Tour run (the real save warns).
- **D5** A replay that cannot be saved is only logged to the console.

## Outcome

Five defects fixed through the existing save modules. No save format changed, and nothing stored is deleted or reset to recover.

- D1: `audio/sfx.ts` takes `safeLocalStorage()`. Test: `src/game/audio/sfx-prime.dom.test.ts`.
- D2, D3, D4 (World Tour): `app/tour-save-note.ts` puts a note on the card when the run cannot be saved, the stored run cannot be
  read, another tab wrote it, or the win could not be added to the save. Tests: `src/game/app/tour-saves.dom.test.ts`,
  `src/game/app/tour-clears.dom.test.ts`.
- D2, D3 (Board): the storage notice banner says it, once per run of failures. Test: `src/game/app/board-save.test.ts`.
- D5: a replay that cannot be saved raises the banner. Test: `src/game/platform/storage/replay-store.test.ts`.

The table's **N** marks are unit or DOM tests. Checked once in Chromium on the PC with a temporary spec (3 passed): blocked
storage (start-up, the stage card note and a running fight), an unreadable World Tour run, a second tab, an unreadable Board game.
Pictures, in the builder's worktree: `.scratch/shots/saves/blocked-stage.png`, `blocked-fight.png`, `tour-unreadable.png`,
`tour-other-tab.png`, `board-unreadable.png`. Full storage, replay failure and the victory card note were not checked in a browser.

Left over: [saved-progress-leftovers](../brainstorm/saved-progress-leftovers.md). No defect was found in the pickers' remembered
choices (memory only) or the arena mount code.
