---
status: done
added: 2026-11-29
---

# JS animations honour the saved Reduce motion setting

sim: no | size: small | blocked-by: none

CSS is covered by the html[data-reduce-motion='true'] rule, but WAAPI `element.animate()` (src/game/fx/ko-still.ts, victory-still.ts and any other call site) and `scrollIntoView({behavior:'smooth'})` are not stopped by it. Call sites that read only the OS media query ignore the saved Settings toggle (`getPrefs().reduceMotion`). Audit src/game and src/ui for these calls, route them through one helper that reads both, and add a unit test (`*.dom.test.ts` if it needs DOM) that fails when the saved toggle is on and the animation still runs.

Evidence (2026-11-29): commits d9307cd47 and 6a4d45a45; tests/repo/reduce-motion-source-guard.test.ts; ko-still.ts, victory-still.ts and help.ts read the saved pref.
