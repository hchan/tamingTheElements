---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests: game audio, net, scenes (1217)

Pinned exact values (each measured twice, deterministic) in 9 files; one reverted production mutation each failed a test of that file:
- audio/hero-voice.test.ts: row keys must be exactly decay/filter/pitch (mutation: extra key on pax).
- audio/reload-chime.test.ts: whole ELEMENTAL_READY_TICKS table (mutation: 1250 to 1251).
- audio/sfx.test.ts: voice-limit loop admits exactly 6 casts (mutation: MAX_SFX_VOICES 12 to 10); dropped a redundant length > 0 (distinctness check already covers empty layers).
- net/linger.test.ts: exactly 10 updates per second (mutation: LINGER_MIN_MS 100 to 50).
- net/match-end.test.ts: exact END_DETAIL list (mutation: relay-closed typo).
- net/netsim.test.ts: seed 1, loss 10 keeps exactly 1791 of 2000; dup 50 duplicates exactly 106 (mutation: dup threshold + 1).
- net/online-consts.test.ts: every END_DETAIL word starts a-z (mutation: empty simEnd).
- net/online-tuning.test.ts: CORRECTION_DECAY is 0.8 (mutation: 0.85).
- scenes/board-fight-runner.test.ts: BOARD_FIGHT_MAX_TICKS is 3000 (mutation: 3001).

Skipped on purpose: pins on sound/score content counts (audio batches change them).

## Still weak (exact list)
- src/game/audio/arcade-audio.test.ts:152 nodes > 0 (55 today, content-dependent)
- src/game/audio/arcade-cues.test.ts:99,119,125
- src/game/audio/stage-music-score.test.ts:21,24,36,59,64
- src/game/audio/stage-music-player.test.ts:110,124,129,147
- src/game/audio/gem-cues.test.ts:10,23-26
- src/game/audio/ash-maw-cue.test.ts:17,20-22
- src/game/audio/element-sfx.test.ts:32,36-39,82,99,106
- src/game/scenes/arena-setup.test.ts:79 (made 4 today, score-dependent)
- src/game/scenes/board-scene.dom.test.ts (3 hits, not examined)
