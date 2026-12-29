---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The built site matches the tested build except for how one CSS minifier writes container queries, seen only by Safari 16.0 to 16.3.

Most tests run a dev or test build. Check the production build as shipped under the Pages sub-path.

## Files

`vite.config.ts`
`index.html`
`src/ui/version.ts`
`tests/repo/every-picture-and-sound-exists.test.ts`

## Outcome

- No code changed, so there is no new test. Picture and sound addresses stay pinned by `tests/repo/every-picture-and-sound-exists.test.ts`.
- Checked in `dist/` built with `VITE_BASE=/tamingTheElements/`: every literal address in HTML, CSS, JS and JSON exists under the base (except `priaUnbalancedLarge.png`, never requested); every non-entry chunk imports cleanly as the first import (12 static chunk cycles, none fails); favicon, entry script and `sim-version.json` are right; version, commit and online address reach the built code; no test hook, Game Master or source map ships; viewport-height fallbacks survive minification.
- Found, not fixed (`vite.config.ts` was off-limits): the default minifier rewrites `@container game (min-width: 701px)` as `(width>=701px)`. Safari 16.0 to 16.3 has container queries but not that syntax, so it would drop those rules on the live site only. Shown with a tiny Vite build, not in a real Safari. `build.cssMinify: false` keeps the source form; a higher `cssTarget` does not.
