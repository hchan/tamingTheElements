---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# stun-meter-doc-status-drift

## Goal

`docs/design/stun-meter.md` line 3 says "(sim hold)", removed 2026-12-17, and the Open section (~line 80) calls `ideas/done/ai-stunned-overlap-open-field.md` blocked although it is in done/. Fix both lines.

## Test

Add a case to `tests/repo/stun-meter-doc.test.ts`: the doc has no "sim hold" and does not call a cited `ideas/done/` file blocked.

## Acceptance

Doc status is current; the new case fails on the old text.
