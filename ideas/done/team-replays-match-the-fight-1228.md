---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
---

# Saved replays of team, tag and Super fights play back the fight that was played

Check by running it that a saved replay of a 2v2 or 3v3 fight against the computer, with tags, Supers and assists,
a time-out, and a given-up fight, goes through record, store, share and playback and ends the same way.

## Files

- src/game/app/arcade-setup.ts
- src/game/replay/playtest-recorder.ts
- src/game/scenes/Arena.ts
- src/game/app/replay-viewer.ts
- src/game/scenes/replay-as-played.dom.test.ts

## Outcome

Nothing was broken. Run through `arcadeLaunch`, the real Arena scene (fake Phaser), the recorder, the IndexedDB replay
store, share text, `parseReplayChecked` and Arena playback, comparing the state hash every 25 ticks, the final hash,
round and match end events and the count of every event kind.

| fight | ticks | result for player 1 |
| --- | --- | --- |
| 3v3 Easy | 4944 | win 2-0 |
| 3v3 Normal, enemy up | 12056 | loss 1-2 |
| 3v3 Hard, player up | 5013 | win 2-0 |
| 3v3 two players | 13641 | loss 1-2 |
| 2v2 Easy, Normal, Hard | 5027, 7852, 5236 | win 2-0 each |
| 1v1 Hard, enemy up | 4170 | loss 0-2 |
| 2v2 two players, on time | 9261 | loss 1-2 |

All nine matched. The four 3v3 fights cover the 24 released heroes. Supers, tag-ins, assists, gems, traps, cleanse,
weather, hazards, terrain swaps and time over all happened. A given-up fight saves no replay, by design.
World Tour (with its Bonus Stage), Survival, Ladder, Daily, Training and the tutorial never record.

Not run: real browsers, real keyboard or pad input (computer players plus seeded button presses), the story-mode
recordings, and fights with crowd control on.

Permanent test (about 12 s): `src/game/scenes/replay-as-played.dom.test.ts`. It fails when the assist picks are
removed from the replay header before playback.
