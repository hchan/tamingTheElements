---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# first-run-hint-under-graphics-notice-1230

Under "The graphics stopped." a key, click or pad press took the first-fight card away unseen and marked it as seen.

## Outcome

The card takes no press while the notice covers the screen (`app/first-run-hint.ts`, `app/first-run-pad.ts`). Test:
`src/game/app/first-run-hint-covered.dom.test.ts` (failed first). The card's own timed fade also stands still under the
notice and starts its full time again afterwards (same test file, failed first). No browser run.

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/first-run-pad.ts`
