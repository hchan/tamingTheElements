---
status: done
added: 2026-12-16
priority: high
---
# Replay viewer needs an h1

The replay screen used a span.heading, so focusHeading (src/ui/keyboard.ts) found no h1 and focus did not move on #replay. Make it h1.heading 'Replay Viewer' (route title). Test in src/game/app/replay-viewer.dom.test.ts.
