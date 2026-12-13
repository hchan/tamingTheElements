---
status: done
added: 2026-12-13
priority: medium
---

# lazyScreen: a throwing mount left a blank page

In `src/game/app/lazy-screen.ts` the success handler called `mount(m, c)` with no try, so a throwing screen mount became an unhandled
rejection: no notice, an empty container and no heading focus. Now it notifies "<label> could not open. Reload the page.", unmounts best
effort, returns to the menu unless the visit was left, and keeps the chunk cached so a later visit mounts again. Test in
`src/game/app/lazy-screen.test.ts`.
