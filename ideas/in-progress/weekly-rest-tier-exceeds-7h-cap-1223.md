---
status: in-progress
added: 2026-12-23
priority: high
class: bug
---
# Weekly rest tier hits the 7 h wall-clock cap (router exit 124)

The 2026-12-20 rest run (raw-20261220-170007-full-1eadcc, f85f48e) was submitted fine, ran 25205 s and was killed by the timeout(1) hardSec cap after spec 480 passed; no Playwright JSON report was written, so the week's rest run is not-run. Split the rest tier into two submits or raise hardSec for it, or trim the specs (see e2e-30min trim ideas). Found while fixing weekly-rest-slo-misrecord-1223 (only the SLO wording was wrong; the miss itself is real).
