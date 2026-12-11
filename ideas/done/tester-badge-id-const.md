---
status: done
sim: no
size: S
added: 2026-12-08
---

# Tester badge id constant

Export `TESTER_BADGE_ID = 'testerBadge'` from src/ui/tester/badge.ts, use it for `badge.id`, and use it in the badge and install DOM tests
instead of `getElementById('testerBadge')` literals. The CSS class literal stays.
