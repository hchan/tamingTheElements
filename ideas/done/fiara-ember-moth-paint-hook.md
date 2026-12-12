---
status: done
added: 2026-12-11
sim: no
size: S
priority: medium
---

# Fiara Ember Moth paint hook

The fluttering Fire Bomb (Fiara, `FLUTTER_OWNER`, `EMBER_FLUTTER_ENABLED`) still draws with the plain Fire Bomb painter. Hook `paintEmberMoth` into `paintTrap` in src/game/fx/trap-paint.ts, same pattern as Bloat Slime and Grave Tusks. Test: src/game/fx/trap-paint.test.ts.

Done 2026-12-11: `paintTrap` takes a trailing `flutter` flag (default `EMBER_FLUTTER_ENABLED`); a Fire Bomb owned by `FLUTTER_OWNER` draws `paintEmberMoth`. Tests in trap-paint.test.ts; magma-vent-paint.test.ts used fiara as a "other owner", now rokcore. Still open: real-game screenshot of the moving flutter.
