---
status: idea
added: 2026-12-21
priority: high
---
# Trim the tour and arcade-super e2e specs (e2e-30min-trim-tour-super-1221)

Goal (nightly e2e under 30 min): per the nightly at e7d792b, tests/e2e/tour.spec.ts (~42 s) and tests/e2e/arcade-super.spec.ts (~41 s) are the next slowest untouched important-tier specs. Trim each by folding same-page tests with test.step, stepping with `?manual=1`, and dropping unread work, keeping every assertion. Keep a spec change only if it passes twice and its summed time drops 15 percent or more on both after-runs.

## Outcome

Open.
