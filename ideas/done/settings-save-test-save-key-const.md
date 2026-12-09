---
status: done
sim: no
size: S
added: 2026-12-08
---

# settings-save dom test: use SAVE_KEY instead of the literal

`src/ui/screens/settings-save.dom.test.ts` hard-codes 'Taming the Elements' twice; import `SAVE_KEY` from `src/game/platform/storage/save-store` instead. Test-only.
