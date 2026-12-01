---
status: done
added: 2026-12-01
---

# arcade-tag.spec.ts picker Tab-order red again on main (line 49) plus 2v2 timeout at line 85

Findings (see e2e-reverify-pc-back): the picker Tab-order test passes 3/3 and 5/5 on current main (d27cb7df1 fix holds). The 2v2 red was the live-region KO line being replaced or queued behind the 1.5 s announcer gap; fixed in the spec (record all live text, one frame per poll, 10 s). Remaining 2v2 reds are PC overload timeouts (page.goto and arena ready at load1 40 to 50 on a 60 s test timeout), tracked in e2e-arcade-tag-2v2-load-timeout.
