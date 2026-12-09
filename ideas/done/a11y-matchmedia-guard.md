---
status: done
priority: low
added: 2026-12-08
---
# a11y-matchmedia-guard

Default `window.matchMedia.bind(window)` in readOsPrefs and applyTouchLayout throws when window exists but matchMedia does not. Guard with typeof check like settings-touch.ts.
