---
status: idea
class: qa
added: 2026-12-20
priority: high
---

# Fix the screens that scroll at desktop sizes

Found by tests/e2e/all-screens-fit-viewport.spec.ts (qa-viewport-fit-all-screens); each is a `test.fixme` entry in OVERFLOWS_TODAY there. Remove the entry when fixed.

- main (menu): scrollHeight 1509 at 1280x720, 1526 at 1366x768, 2140 at 1920x1080 (fits at 1900x995).
- settings: 1514-1797 px at all four sizes.
- about: 875 at 1280x720, 886 at 1366x768.
- keyBindings: 4178-4849 px at all four sizes (may deserve an exempt entry in helpers/viewport-fit.ts instead, as a long list).
- victory/defeat: bare hash falls back to the menu; a real results screen needs a played match to check (cover in a follow-up).

acceptance: the fixme entries are gone and the spec passes on the PC.
