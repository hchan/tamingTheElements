---
status: done
added: 2026-12-10
sim: no
priority: medium
---

# Export the five newer trap flags and owners from src/core

`src/core/index.ts` line 81 re-exports only the original six trap flags and owners from `./data/arcade-traps` (ASH_MAW, BLOAT_SLIME, BRINE_LEECH, GRAVE_TUSKS, LAVA_CRACK, RIME_URCHIN flags; LAVA, LEECH, MAW, SLIME, TUSK, URCHIN owners). `RESONANCE_CHIME_ENABLED`, `STONE_SHELL_ENABLED`, `DUST_DEVIL_ENABLED`, `EMBER_FLUTTER_ENABLED`, `GNARLROOT_ENABLED` and the owners `CHIME_OWNER`, `SHELL_OWNER`, `DEVIL_OWNER`, `FLUTTER_OWNER`, `GNARL_OWNER` exist in `src/core/data/arcade-traps.ts` but are not exported. The Guide (`src/ui/screens/guide-data.ts`) and `REAL_TRAP_FLAGS` in `src/game/hud/kit-names.ts` therefore cannot read them: eslint `no-restricted-imports` and depcruise reject deep imports of `@core/data/arcade-traps`.

Scope narrowed 2026-12-12: devil is wired (see signature-slot3-cyclonius); the open part is shell and gnarl.

## Slice

1. One export line in `src/core/index.ts` adding the ten names (needs the owner, shared file).
2. Wire `REAL_TRAP_FLAGS` in `kit-names.ts` (chime, shell, devil, flutter, gnarl; the comment at line ~90 says they stay absent until this export lands).
3. Apply the saved Guide patch (built in worktree agent-a3492e28a56d554c2; summarised here so it is not only in scratch):
   - `src/ui/screens/guide-data.ts`: import the five flags and five owners from `@core/index` (the patch used `@core/data/arcade-traps`; switch to the index once exported). Extend `SignatureFlags` with optional `chime`, `shell`, `devil`, `flutter`, `gnarl` booleans; add them to `REAL`; in `enabledSignatureHeroes` push `CHIME_OWNER`, `SHELL_OWNER`, `DEVIL_OWNER`, `FLUTTER_OWNER`, `GNARL_OWNER` after the original six, in that fixed order; update the doc comment.
   - `src/ui/screens/guide-data.test.ts`: two tests under "Trap card signature rows". (a) Each new flag yields its owner (echo, rokcore, cyclonius, fiara, treenoc), all eleven on gives the fixed order pax, curomo, sindarosa, lavax, ishimi, morblass, echo, rokcore, cyclonius, fiara, treenoc, and turning the five off leaves 6. (b) With each flag on, the trap card variants contain its name (Resonance Chime, Stone Shell, Dust Devil, Ember Flutter, Gnarlroot); gnarl alone gives only `Gnarlroot`.
   - `ideas/brainstorm/signature-slot3-echo.md`: one progress line, "Guide now wires all 11 dark trap flags".

- 2026-12-11 progress: the Rokcore (Stone Shell) and Fiara (Ember Flutter) flags are what keep the Guide from ever showing those rows even when on (`enabledSignatureHeroes` in guide-data.ts); this export unblocks them. Blocked until the Gnarlroot painter builder releases src/core/index.ts.

- 2026-12-14 done: `GNARLROOT_ENABLED`, `GNARL_OWNER`, `STONE_SHELL_ENABLED`, `SHELL_OWNER` added to the `src/core/index.ts` export (the other six were already exported); `src/core/index.test.ts` pins them. Slice items 2-3 (kit-names, Guide) are UI wiring outside this export WP, not done here.
