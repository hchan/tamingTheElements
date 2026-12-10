---
status: done
added: 2026-12-01
---

# help-backdrop: test garbage stored counter values

## Problem

`nextCount` in `src/ui/screens/help-backdrop.ts` parses the sessionStorage counter; garbage values had no test.

## Proposed fix

None needed: the code already sanitises ('abc' and '-3' act as 0, '2.7' floors to 2). Tests only.

## Test

`src/ui/screens/help-backdrop.dom.test.ts`, `it.each` over the three values; checks the chosen splash and the stored next count (1, 1, 3).
