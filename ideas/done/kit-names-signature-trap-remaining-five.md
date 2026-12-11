---
status: done
priority: low
added: 2026-12-10
---

# Kit names: signature trap names for the remaining five

`SignatureTrapFlags` gained five optional fields (`chime`, `shell`, `devil`, `flutter`, `gnarl`; optional so `action-bar-arcade.test.ts` keeps compiling) and `REAL_TRAP_FLAGS` mirrors the dark sim flags. `signatureTrapName` returns Resonance Chime, Stone Shell, Dust Devil, Ember Flutter and Gnarlroot for echo, rokcore, cyclonius, fiara and treenoc when the flag is on, reading `SIGNATURE_TRAP_TEXT[owner].name`. Owners and flags are imported from `@core/data/arcade-traps` because `src/core/index.ts` does not re-export them yet. Parent: [signature-slot3-rokcore](../brainstorm/signature-slot3-rokcore.md); see [signature-trap-label-wire](signature-trap-label-wire.md).

Open: `REAL_TRAP_FLAGS` leaves the five new fields absent (off) and the owner ids are local literals, because `src/core/index.ts` does not re-export `RESONANCE_CHIME_ENABLED`, `STONE_SHELL_ENABLED`, `DUST_DEVIL_ENABLED`, `EMBER_FLUTTER_ENABLED`, `GNARLROOT_ENABLED` or `CHIME_OWNER`..`GNARL_OWNER` and `@core/data/*` imports are lint-restricted. A core slice must add that export; then wire the flags here.
