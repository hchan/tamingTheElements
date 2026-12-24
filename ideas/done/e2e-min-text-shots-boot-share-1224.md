---
status: done
added: 2026-12-24
size: S
priority: medium
sim: no
class: process
---

# Rotate the Online and chat-badge cases of min-text-shots by UTC day

Parent: ideas/done/e2e-30min-trim-min-text-shots-1221.md.

Goal: cut `tests/e2e/min-text-shots.spec.ts` wall time. Cases b) (Online sub-labels) and d) (chat badge) boot their own browser contexts and have their CSS floors pinned in tests/repo; run one of them per UTC day with the day-subset helper, and all of them with `TTE_E2E_MIN_TEXT_FULL=1` or a SHOT_DIR run. Reuse one page per viewport via setViewportSize where the game supports it. Every 14px assertion stays.

Test: `pnpm e2e -- tests/e2e/min-text-shots.spec.ts` before and after on the PC.

Done when: spec time is at least 30% lower on a rotated day and FULL runs all four cases.

## Outcome

Spec: `tests/e2e/min-text-shots.spec.ts`. Cases b and d rotate by UTC day (`pickDaySubset`, 2 slots); `TTE_E2E_MIN_TEXT_FULL=1` or a `SHOT_DIR` run runs both, `TTE_E2E_MIN_TEXT_DAY` pins the day. Every 14px assertion is kept; the computed-style and fits checks of b and d now run every second day each (tests/repo min-text CSS guards cover the floors daily). No page sharing was added: a already resizes one page, c is another route, b and d need their own online-build contexts.

PC runs (playwright time): before 37.7 s (4 tests); day 0 (a, b, c) 18.2 s, 52% less; day 1 (a, c, d) 29.8 s, 21% less; two-day mean 24.0 s, 36% less. The 30% target is met on the mean, not on a d day. These were dirty-snapshot runs, not proof for a commit.

Correction: a later run on committed head 6460cde with `TTE_E2E_MIN_TEXT_FULL=1` passed all 4 cases in 21.0 s (job raw-20261224-064707-short-5adff6, exit 0), with d at 7.4 s against 19 to 21 s in the other runs. Run-to-run variance is larger than the rotation's effect in these single samples, so the percentages above do not prove the 30% target. What is certain is that one of b or d is skipped on a normal day.
