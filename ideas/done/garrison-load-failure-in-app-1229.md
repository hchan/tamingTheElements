---
status: done
added: 2026-12-29
priority: medium
class: bug
sim: no
---
# Garrison in the app: an unreadable save said "No heroes yet."

After a reload, a save that cannot be read made the Garrison say "No heroes yet." (hero details: "Unknown character"),
as if every Snagged hero were gone. The screens already had a "Could not load your heroes. Try again." state with Retry
([garrison-load-error-state](garrison-load-error-state.md)), but `flowScreens` in the app turned every failed read into
"no save", so players never saw it.

## Outcome

The app's loaders now pass the failure on. Test: `src/game/app/flow-screens.dom.test.ts`.
