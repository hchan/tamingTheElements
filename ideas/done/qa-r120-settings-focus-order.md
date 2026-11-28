---
status: done
added: 2026-11-27
source: qa-r120-findings
---

# Settings focus order: Save before the fields it saves

From QA r120 N4 (low), still open on main. Settings focus starts at Save, then Back, then the sections (SUMMARY Audio, ...). Save comes before the fields it saves, which reads backwards.

Idea: put Back and Save last (or Back first) so Tab order follows the page. Add a DOM test that asserts the tab order.

Code: src/ui/screens/settings.ts.

Shipped: Back and Save moved to the end of the settings form so Tab order follows the page (settings.ts, DOM test).
