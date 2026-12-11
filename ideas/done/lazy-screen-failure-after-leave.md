---
status: done
priority: low
added: 2026-12-08
---

# Lazy screen load failure navigates to the menu after the player left

`lazyScreen` (src/game/app/lazy-screen.ts) calls `navigateHash('main')` when its chunk fails to load, even if the player already left that
screen (visit unmounted). That yanks them off whatever screen they moved to. Navigate only while the visit is still mounted (as guide-lazy.ts
does with `gone`); keep the notice and the retry reset.
