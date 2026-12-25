---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# Sound truth check: right sound, right moment, once, and it stops

Check sound as a whole (cues and states), write the tables here, then fix at most the worst five defects.

## Marks

T = proven by an existing test. N = proven by a new test (this work). M = the behaviour as found was measured (files, or
the real page on the PC). The fixes were not re-measured in a browser.
C = read from code only. Paths are under `src/game/`. Nobody listened by ear.

Three sound paths: **arena** (AudioManager, one context per battle: samples and stage music), **synth layer**
(`audio/arcade-audio.ts`, on the arena's sfx bus; World Tour, Versus, Training, lessons; **not** online) and **UI**
(`audio/sfx.ts`, one context for the whole page).

## Table of cues (as found; verdicts note what changed)

| Cue | Sound | Module | Verdict | Mark |
|---|---|---|---|---|
| Hit (light to heavy, super-strength) | `damage` sample with pitch variety; synth thump or impact and combo tick | sound-map, arcade-cues | plays | T, M |
| Hit by element | `sfx_{element}_hit` on the page context, plus the hero's synth hurt voice; also for a harmful status starting | event-fx, status-fx-view, sfx, hero-voice | plays (part of D3) | T, M |
| Block, parry, guard crack, dodge, clang | synth guard, parry, crack, dodge, clang | arcade-cues | plays | T |
| Dash, super jump, roll, diverted shot | synth dash at different pitches | arcade-cues | plays | T |
| Super | `whoosh` with music duck plus synth boom (two layers, both intended) | sound-map, arcade-cues | plays | T |
| "Super ready" | none (`meterLevel` is silent on purpose: the meter shows it) | arcade-cues SILENT | silent by design | T |
| Ability cast | the ability's legacy sample plus the element `cast` cue (`capture` has its own event cues) | cast-sounds, arena-feeds | plays | T |
| Ability ready again | synth tick, pitched by team, at most one per slot per 0.5 s | cast-sounds, arcade-audio | plays | T |
| Elemental cast, reload | synth per element; reload chime | arcade-cues, arcade-audio | plays | T |
| Snag, captured, failed | synth rope whip; `capture`, `evilLaugh` with duck | arcade-cues, sound-map | plays | T |
| Traps (set, arm, trigger, douse) | synth thunk, click, pop, hiss, and per-hero variants | arcade-cues | plays | T |
| Tag / swap | `swap` sample (`tagIn` synth silent on purpose); hero voice tag-in | sound-map, hero-voice | plays | T |
| KO | synth ko, music cut 300 ms and duck 600 ms; hero voice | arcade-audio | plays | T |
| Round start / FIGHT (the countdown) | synth round (or sudden), fight. No 3-2-1 count exists | arcade-cues | plays, but see states: locked audio | T |
| Round end | synth youWin, youLose or roundEnd | arcade-cues | plays | T |
| Match end | `victory` or `death` sample plus synth match | sound-map, arcade-cues | **defect D1**, fixed: was cut off by the teardown 1.2 s later | N, M |
| Refused press | synth denied buzz | swap-feedback, arcade-audio | plays | T |
| Crowd control, ice shatter, resisted | synth per kind | arcade-cues | plays | T |
| Weather change | synth stinger per weather; ending is silent on purpose | arcade-cues | plays | T |
| Stage hazard | synth warn and strike | arcade-cues | plays | T |
| Element gems (live, `GEMS_ON`) | synth pickup or fizzle per element | arcade-cues, gem-cues | plays | T |
| Heal, cleanse | synth heal chime; `sfx_{element}_cleanse` sample | arcade-audio, arena-feeds | plays | T |
| Low life | heartbeat (left out with two local players) | arcade-audio | plays | T |
| Tour rush wind-up | UI `cast` fire | tour-arena | plays | T |
| Menu click, confirm | `click` or `confirm` synth in the element's voice; the first gesture of a visit is silent by design; disabled controls silent | ui-sfx, sfx | plays | T |
| Menu focus move | none | (none) | silent: no earlier idea asks for one | C |
| Back / Escape key | none unless it clicks a control (the pause dialog's buttons click) | ui-sfx | silent: no earlier idea asks for one | C |
| Online match | samples, casts, cleanse, stage music. **No synth layer**: no block, KO, round, refusal, ready or gem cues | online-arena `arcadeView` | reported, not changed | C |
| Replay | stage music only, no cues (`REPLAY_TICK` is silent) | arena-tick-pipeline | by design | T |

## Table of states (as found; verdicts note what changed)

| State | Should | Does | Verdict | Mark |
|---|---|---|---|---|
| Menu music | none exists | only stage music in a battle | nothing to do | C |
| Fight music | the stage score while the fight is up | starts once audio is unlocked; stops on match end and teardown | see the next row | T |
| First click that unlocks audio | sound from the first battle tick, since the player already clicked "Fight!" | the arena's audio waits for a key or click made **inside** the battle: opening calls and music are silent until then | **defect D2**, fixed | N, M |
| Pause | cues stop; music may go on | ticks stop, so no new cues; music goes on, but a duck or KO cut in force stays for the whole pause | minor defect D5 | C |
| Hit-stop | cues for the hit, no repeats | ticks continue; events play once by id | fine | T |
| Window loses focus | silence, nothing saved up | Phaser suspends the battle's context but the fight goes on: its cues are started on the stopped clock and sound at once on return, and the page context (element hits, casts, statuses, cleanse) goes on playing | **defect D3**, fixed | N, M |
| Tab hidden and shown | silence; no burst | the game loop stops; context suspended; synth layer gated by `document.hidden` | covered by D3 | C |
| Leaving a fight midway | all sound stops | game destroyed, context closed, synth nodes disconnected | fine | T (nodes), C |
| Rematch, next tour fight, Training reset | fresh start, one copy of everything | each is a new game, scene, context and layer | fine | C |
| From one arena screen to another | nothing carried over | same teardown | fine | C |
| Two players at one screen | cues for both, winner's sounds | ready chimes pitched by team, Player 2 win plays the winning cues, no heartbeat | by design (local-two-player-words-and-sounds-1224) | T |
| Mute (Ctrl-M, fight only) | everything silent, saved | master gain 0 and nothing started; UI sounds read the saved flag | fine; not available in replays | T |
| Music and effects sliders | reach everything | arena buses at battle start ("the next battle uses them"); UI sounds on every play; synth layer through the sfx bus | fine | T, C |
| Reduced motion | sound unchanged | audio never reads it | fine | C |

## Sound files

- 40 files in `public/assets/snd/` and 8 in `public/assets/audio/`; all 48 exist and decode (M, `afconvert`).
- Unused, nothing deleted (M, `castSoundFor` over every ability plus the sound map): `board_room_applause`,
  `candy_dish_lid`, `cirmsonFire` (byte copy of `crimsonFire`), `door_knock_3x`, `fade`, `fadeIn`.
- Test and dev builds load no battle samples unless the URL has `?ff=audio`, so no other e2e spec hears them.
- Over full scale in the file itself (M): `iceShock` 1.023, `iceBlast` 1.010, `swap` 1.010, `stick` 1.147.
- `death` (8.18 s) is below 0.02 for its first 1.5 s and peaks (0.28) near 4 s; `victory` (2.9 s) peaks (0.97)
  between 1.25 and 1.5 s (M). The battle's context is closed about 1.2 s after the match ends, so the defeat
  sound is never heard and the fanfare stops before its peak (D1).
- The arena has no limiter; master gain is 1.
- Sample sums rendered offline, default volumes, both starting together (M): one cast plus a hit up to 1.30
  (`iceShock` + `damage`, 425 samples over), super `whoosh` + cast + hit up to 1.27, two identical casts up to 2.2,
  two element hits on the page context up to 1.05. Synth cues and music add to these. In the real page, without
  battle samples loaded, arena contexts peaked at 0.69 and the page context reached 1.075 (2 samples over).

## Outcome

Three defects fixed, each with tests in `src/game/audio/sound-truth.test.ts` that failed before the fix:

- **D1** the match-end sound outlives the battle: `victory` and `death` play on the page context (`sharedTail`), and are
  cut by the next battle, a menu click or the main menu.
- **D2** a battle started from a menu click is heard from its first tick: the arena audio unlocks at once when the
  context is already running.
- **D3** nothing is saved up while the window is out of focus: the arena starts no cue on a held context, and the page
  context says nothing between blur and focus.

Not fixed (see `ideas/brainstorm/sound-leftovers-1224.md`): clipping in loud moments (a mix decision that needs ears),
online without synth cues, a duck lasting through pause, unused files.

Browser check on the PC: one run before the fixes covered fight, pause, blur, leaving, rematch and both results, without
battle samples loaded. The run after the fixes passed `arcade-audio`, `audio-mute` and `sfx-wiring`, but the temporary
probe failed on its own faults (it mashed the join key `J`, and ran out of its time limit), so it recorded nothing.
Nobody listened by ear.
