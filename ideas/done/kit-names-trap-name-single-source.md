---
status: done
added: 2026-12-15
priority: low
---
# signatureTrapName reads every name from SIGNATURE_TRAP_TEXT

Scout claim (verified with git grep): `signatureTrapName` in src/game/hud/kit-names.ts hard-coded six names (Grave Tusks, Brine Leech, Ashen Maw, Lava Crack, Bloat Slime, Rime Urchin) that already live in `SIGNATURE_TRAP_TEXT`, while the five newer ones read it. Fix: all eleven read `SIGNATURE_TRAP_TEXT`. Guard: new tests/repo/signature-flag-maps-mirror.test.ts keeps HUD `REAL_TRAP_FLAGS` and UI `REAL_SIGNATURE_FLAGS` identical. Non-sim; no src/core edit.
