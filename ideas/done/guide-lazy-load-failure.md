---
status: done
added: 2026-12-08
sim: no
priority: medium
---

# Guide lazy load failure handler

`src/ui/screens/guide-lazy.ts` loads the Guide chunk with `import('./guide')` and no rejection handler. On failure notify "Guide could not load. Reload the page." and go to #help, skipping both if the screen was unmounted. Pattern: `src/game/app/lazy-screen.ts`. Also folds in the README Cleanse/Run key listing for local two-player (readme-cleanse-run-keys).
