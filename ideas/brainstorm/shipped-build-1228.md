---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The built site was checked for bugs that the dev and test builds cannot show.

Most tests run a dev or test build. Check the production build as shipped under the Pages sub-path.

## Files

`vite.config.ts`
`index.html`
`src/ui/version.ts`
`tests/repo/every-picture-and-sound-exists.test.ts`
