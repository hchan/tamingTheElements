---
status: done
added: 2026-12-02
sim: no
size: S
---

# Team stack hero stats text clipped with no title

## Problem

`src/ui/styles/team-stack.css:102-107` gives `.teamStack .tsStats` `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`, and `src/ui/screens/team-stack.ts:108` creates the span with `el('span', 'tsStats', hero.stats)` and no `title` or aria-label. A desktop player cannot read the clipped text.

## Proposed fix

In `fillDetail` (`src/ui/screens/team-stack.ts:108`) set `title` to `hero.stats` on the span. `fillDetail` rebuilds the detail on every repaint, so the title stays in sync after updates.

## Test

In `src/ui/screens/team-stack.dom.test.ts`: the `.tsStats` span's `title` equals its `textContent`, also after `update()` with a different stats string. Fails without the fix.
