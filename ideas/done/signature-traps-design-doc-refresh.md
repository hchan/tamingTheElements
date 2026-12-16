---
status: done
added: 2026-12-15
priority: low
---
# Refresh the signature-traps and action-bar-kits design docs

docs/design/signature-traps.md says five of twelve are live; six are (Brine Leech live since SIM_VERSION 165, `BRINE_LEECH_ENABLED = true` in src/core/data/arcade-traps.ts, commit 534e1bd4d). Ember Flutter now paints with `paintEmberMoth` (src/game/fx/trap-paint.ts, commit 43d9b8ccf). Saved-binding migration is done (`migrateBindings`, commit 660949a82), but action-bar-kits.md still calls it a follow-up. Docs only; section 7 of action-bar-kits.md stays.
