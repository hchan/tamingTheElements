---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The stage music stops when an online fight ends because the link is lost or the two sides disagree

A hunt through the music: unlock on the first click or key, volume and mute, pause and a hidden tab, rematch, leaving mid-fight, stage changes, looping and the KO cut. An online fight that stopped by forfeit (a timeout or a concession) or by desync left the arena on screen behind its end line with the stage music looping, because that stop never reaches the Arena's match end.

## Files

- `src/game/app/online-arena.ts`
- `src/game/app/online-arena.dom.test.ts`
- `src/game/app/online-arena-music.dom.test.ts`
- `ideas/done/music-everywhere-1228.md`

## Outcome

- A forfeit or desync status now cuts the music bus for the rest of that arena. Test: `src/game/app/online-arena-music.dom.test.ts`.
