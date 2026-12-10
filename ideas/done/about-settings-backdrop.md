---
status: done
priority: low
added: 2026-12-08
---

# Credits (About) and Settings header backdrops

The About and Settings `h1` headers now show a rotating `credits` / `settings` splash through `loadSplashIndex`/`applyBackdrop` (shared src/ui/screens/screen-backdrop.ts: per-slot session counter `tte.<slot>Splash`, arena-art fallback, as Help and Online). CSS src/ui/styles/screen-backdrop.css uses a scrim that darkens toward the bottom for the mid-teal water art. Test: src/ui/screens/screen-backdrop.dom.test.ts (slot asked, rotation, fallback; mutation-proven by swapping the Settings slot). Real-game screenshot not taken: unverified.
