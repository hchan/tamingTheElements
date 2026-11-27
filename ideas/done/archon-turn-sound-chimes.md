---
status: done
added: 2026-11-12
---

# Reload chimes

Source of the idea: Archon II. Archon II chimes when an attack recharges, pitch by side. A subtle ready-cue per ability, which also helps accessibility and the audio layers.

Done (view only, no sim change): the player's elemental has `ready` (`ReloadChime`, commit 2f1738fac); every action-bar slot has `readyAbility` (synthesized in `arcade-cues.ts`, no asset files), decided by `ReadyChimeThrottle` in `src/game/audio/cast-sounds.ts` (first sight silent, one chime per slot per cooldown, 0.5 s minimum gap per slot, a new round is silent) and played through `abilityReady` in `arcade-audio.ts` (pitch by team: player 1, opponent 0.75; muted, locked and hidden-tab silence it). Fed from `playCasts` in `src/game/scenes/arena-feeds.ts`.
