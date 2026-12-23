---
status: done
added: 2026-12-23
priority: high
class: bug
---
# Weekly rest tier hits the 7 h wall-clock cap (router exit 124)

The 2026-12-20 rest run (raw-20261220-170007-full-1eadcc, f85f48e) was submitted fine, ran 25205 s and was killed by the timeout(1) hardSec cap after spec 480 passed; no Playwright JSON report was written, so the week's rest run is not-run. Split the rest tier into two submits or raise hardSec for it, or trim the specs (see e2e-30min trim ideas). Found while fixing weekly-rest-slo-misrecord-1223 (only the SLO wording was wrong; the miss itself is real).

## Outcome

Design (b), soft deadline: the PC full lane exports `TTE_E2E_GLOBAL_TIMEOUT_SEC` = hardSec minus 30 min (`tools/ci/soft-deadline.ts`, `tools/ci/pc-job.ts`), which `playwright.config.ts` reads as `globalTimeout`. A run that would hit the 7 h cap now stops at 6.5 h, the reporters write results.json, and `finishStatus` records it `partial: true` (reason `partial: ...`, real counts) instead of not-run; the rest collect raises a `RED stage=rest partial` line and a notice. The cap is not raised. Test: `tests/repo/weekly-rest-soft-deadline.test.ts`. Sharding (design a) is the follow-up `weekly-rest-shard-k-of-n-1223`, because a partial run cuts the same tail of specs every week.
