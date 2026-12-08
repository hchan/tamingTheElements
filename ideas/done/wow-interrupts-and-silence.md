---
status: done
added: 2026-11-12
---

Status: silence (SILENCE_TICKS, no casts) is in the sim (31b68fc5a); the ability-cooldown lock and a visible cast bar are not built.

# Interrupts and silence

Source of the idea: World of Warcraft arena PvP. A short silence that also locks an ability cooldown, used to stop a cast or a Super wind-up. Fits Archon's chimes and cast-bar tells; needs a visible cast bar.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

## Progress (2026-11-29, non-sim slice)

Already built (git grep): silence status `StatusId.silenced`, `SILENCE_TICKS` = 60, `CcKind.silenced`, `isSilenced` blocks casts in `systems/abilities.ts`, Ember prime applies it (`cc-silenced.test.ts`), `ccStarted` event, scripted-AI cleanse of a silence, audio cue `ccSilence`, fx look/parts (`fx/cc-fx-look.ts`, `cc-fx-parts.ts`), HUD status chip `SILENCED` (`hud/status-icons.ts`).

Missing: (1) a silence-left accessor on `ArcadeView` (src/core, sim-adjacent, not done here); (2) a per-tile lock label on the ability tiles; (3) the ability-cooldown lock that an interrupt adds (sim); (4) a cast bar. Windup cue exists only for World Tour (`app/tour-windup.ts`).

Built: pure model `src/game/hud/cast-lock.ts` (`castLockOf`, label/note/fraction, tested). Not yet wired into the action bar; needs (1).
