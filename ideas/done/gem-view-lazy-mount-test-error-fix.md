---
status: done
priority: high
added: 2026-12-10
---
# Gem view lazy-mount test error fix

arena-lazy-views.test.ts did not mock ../fx/gem-view, so the real mountGemView ran against a fake scene without `events` and raised 2 unhandled rejections (core project exit 1). Fix: mock gem-view, supply `gems`/`setGemFx` deps, assert the gem feed is handed back. Production scenes always have `events`, so gem-view is unchanged.
