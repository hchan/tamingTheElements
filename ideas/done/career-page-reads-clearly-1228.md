---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The World Tour result page is one centred column with links that read clearly over the arena art.

## Files

- `src/game/app/flow-results.ts`
- `src/ui/styles/career-result.css`
- `src/game/app/flow-results.dom.test.ts`
- `ideas/done/career-page-reads-clearly-1228.md`

## Outcome

The two faults were reported against the career page. On `#currentObjectives` they are not there: it has no "Main Menu"
control, only its heading is centred (as on Settings and Key Bindings), and its "Back" link passes 4.5:1 (5.38 at the 5th
percentile of the pixels behind it). Nothing changed there. Both faults were real on the result page (`#victory`, win or
loss): the heading and quote were centred, while the XP line, the objectives note and the three underlined links sat on the
left, over pale rock art. "Current Objectives" measured 3.46:1 there (5th percentile).

The page is now centred and the three links are filled menu buttons (12:1), with the usual gold focus ring. Test, seen
failing without the fix: `src/game/app/flow-results.dom.test.ts`.

Pictures (real game on the PC, temporary spec, 1280x720 and 1920x1080, kept in the worktree's `.scratch/`): the result page
after a win and a loss, before and after; `#currentObjectives` at chapter 4 with the Eternal Void beaten; Settings showing
"Title: Elemental Master". No wrong words, clipping or overlap on those, or on the Garrison, Key Bindings and main menu one
click away.

Seen on the way, not changed: after the last chapter is begun, Current Objectives says "No objectives at this time.", which
is flat for a finished story.
