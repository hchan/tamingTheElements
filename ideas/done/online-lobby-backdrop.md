---
status: done
priority: low
added: 2026-12-08
---

# Online lobby backdrop

The Online lobby root (`#lobby`) now shows a rotating `online` splash through `loadSplashIndex`/`applyBackdrop` (src/ui/screens/online-backdrop.ts, called from src/game/app/online-lobby-view.ts; CSS in online-lobby.css). Same session-counter scheme as the Help header (own key `tte.onlineSplash`); with no online art or a failed fetch it falls back to the arena art, exactly as Help does. `SplashSlot` gained `online`, `settings`, `credits`. Test: src/game/app/online-backdrop.dom.test.ts (it lives under game/app because ui may not import game/app).
