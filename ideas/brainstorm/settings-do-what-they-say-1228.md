---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Check that every Settings option does what its label says

## Goal

Trace every option on the Settings screen (and Key Bindings, reached from it) from the stored value to everything that should
read it, in menus, in a fight started afterwards and in a fight already running. Fix the faults a player would notice. Saving,
loading, importing, per-hero own settings and the Training arena size are out of scope. The pause menu offers none of these
options, and Settings cannot be opened during a fight, so no option can change under a running or paused fight.

| Option | Read by | Verdict |
|---|---|---|
| Music volume | fight audio, set when the fight is built | ok |
| Sound effects volume | menu clicks, fight sounds, result sounds | ok |
| Ctrl-M mute (note under the sliders) | every Arena fight, menu sounds, kept between visits | ok; sliders do not show the muted state |
| Key Bindings, key reset, fighting layout | keyboard in all fights, action bar, Help | ok; reset covers every action |
| Gamepad buttons and their reset | all fights, pause edge, Help, gamepad note | fault: Fixed keys still said GAMEPAD START after Pause moved (fixed) |
| Stick deadzone and its reset | movement stick in all fights, pad-in-use test | ok; menus (0.6) and right-stick Tag 2 / Assist (0.5 / 0.4) use fixed values |
| On-screen buttons (touch screens) | touch layout | traced only; phone work is dropped |
| Size | CSS scale on menus and fights | ok (Training arena left as it is) |
| Game speed | every local fight; 1x online and replays | ok |
| Show damage numbers | HUD numbers and shock numbers | ok |
| Reduce motion | shake, particles, spins, HUD | ok |
| High contrast | borders, palette, HUD | ok |
| Record playtests | Versus only; Replay viewer list | fault: label promised every fight (text fixed); unticking also hid kept recordings (fixed) |
| Forget online guest | stored token; each Online screen makes a new client | ok |
| Cheats / Tester options | tester session and panel | ok |

## Files

## Progress

- Audit done; three faults fixed, each with a DOM test seen failing first.

## Outcome
