---
status: done
added: 2026-11-28
---

# Nightly push needs a second chance and a visible cause

On 2026-11-28 the 02:00 job stopped with "claude failed (exit 1); stopping, nothing is recorded". One failed fix call blocked the whole push, nothing retried, and the error text was thrown away, so the cause is unknown. By morning main was 936 commits ahead and the owner had to notice and ask.

Shipped in this commit: one retry of a non-timeout claude failure, and the last two output lines in the stop reason.

Still open:
- A second push attempt (for example 09:00 and 14:00) that re-runs the full gate on current main, because most reds are fixed on main by daytime; today every red still listed was already fixed by the UI fixers.
- If the fix loop cannot run at all, still push the last sha whose full run had no new reds (`lastGreenSha`), never HEAD.
- Surface "NOT PUSHED" in `coord:show` so the coordinator tick sees it at 02:00, not 08:43.

## What shipped
`coord:show` prints a `== nightly ==` line (`NOT PUSHED: <reason>` or pushed); `nightly:status` already printed it via morningReport. `collect-and-fix` now calls `pushLastGreen` when the fix loop pushed nothing: it pushes the newest history sha with no new reds (`lastCleanRun`), through the normal `pushCleanNight` checks and `pushArgsFor` (never HEAD). Still open: the 09:00/14:00 second full-gate attempt (needs launchd/plist changes).
