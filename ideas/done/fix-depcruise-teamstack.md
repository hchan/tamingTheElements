---
status: done
added: 2026-12-15
priority: high
---
# fix-depcruise-teamstack
team-stack.dom.test.ts imported game/app/arcade-pick (ui-layering depcruise error, found by the hot-dot B2 builder's gate:commit). The parsePick round trip moved to src/game/app/arcade-pick.test.ts; the dom test checks only the form fields.
